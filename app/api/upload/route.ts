import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { photoAccess } from '@/lib/auth';
import { APP_URL } from '@/lib/env';
import { deletePhoto, savePhoto } from '@/lib/photos';

const MAX = 25 * 1024 * 1024;

/** One photo per request, sent as the raw body. */
export async function POST(req: NextRequest) {
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(APP_URL).origin && new URL(origin).host !== req.headers.get('host')) return fail('Not allowed.', 403);

  const gatheringId = req.nextUrl.searchParams.get('g') ?? '';
  const who = await photoAccess(gatheringId);
  if (!who) return fail('Sign in or answer the invitation first.', 403);
  const [n] = await sql`select count(*)::int as n from photos where gathering_id = ${gatheringId}`;
  if (n.n >= 1000) return fail('This album is full.', 409);

  if (Number(req.headers.get('content-length')) > MAX) return fail('That photo is over 25 MB.', 413);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX) return fail('That photo is over 25 MB.', 413);
    chunks.push(chunk);
  }

  const id = randomUUID();
  let dims;
  try {
    dims = await savePhoto(id, Buffer.concat(chunks));
  } catch (error) {
    console.error('[photo]', (error as Error).message);
    return fail('That file isn’t a photo we can open.', 415);
  }
  try {
    await sql`insert into photos ${sql({ id, gathering_id: gatheringId, user_id: who.userId, rsvp_id: who.rsvpId, ...dims })}`;
  } catch (error) {
    await deletePhoto(id);
    throw error;
  }
  return NextResponse.json({ id });
}

/** The person who added a photo, or the host, can take it down. */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const [photo] = await sql`select p.gathering_id, p.user_id, p.rsvp_id, g.host_id from photos p
    join gatherings g on g.id = p.gathering_id where p.id::text = ${id}`;
  const who = photo && (await photoAccess(photo.gathering_id));
  const mine = who && (who.userId ? who.userId === photo.user_id || who.userId === photo.host_id : who.rsvpId === photo.rsvp_id);
  if (!mine) return NextResponse.json({ error: 'You can only remove your own photos.' }, { status: 403 });
  await sql`delete from photos where id = ${id}`;
  await deletePhoto(id);
  return NextResponse.json({ ok: true });
}
