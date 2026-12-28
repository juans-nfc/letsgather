import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { photoAccess } from '@/lib/auth';
import { fromUs, readBody } from '@/lib/body';
import type { Key } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { deletePhoto, savePhoto } from '@/lib/photos';

/** One photo per request, sent as the raw body. */
export async function POST(req: NextRequest) {
  const t = await getT();
  const fail = (error: Key, status: number) => NextResponse.json({ error: t(error) }, { status });
  if (!fromUs(req)) return fail('Sign in or answer the invitation first.', 403);
  const gatheringId = req.nextUrl.searchParams.get('g') ?? '';
  const who = await photoAccess(gatheringId);
  if (!who) return fail('Sign in or answer the invitation first.', 403);
  const [n] = await sql`select count(*)::int as n from photos where gathering_id = ${gatheringId}`;
  if (n.n >= 1000) return fail('This album is full.', 409);
  const body = await readBody(req, 25 * 1024 * 1024);
  if (!body) return fail('That photo is over 25 MB.', 413);

  const id = randomUUID();
  let dims;
  try {
    dims = await savePhoto(id, body);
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

/** The person who added a photo or video, or the host, can take it down. */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const [photo] = await sql`select p.gathering_id, p.user_id, p.rsvp_id, g.host_id from photos p
    join gatherings g on g.id = p.gathering_id where p.id::text = ${id}`;
  const who = photo && fromUs(req) && (await photoAccess(photo.gathering_id));
  const mine = who && (who.userId ? who.userId === photo.user_id || who.userId === photo.host_id : who.rsvpId === photo.rsvp_id);
  if (!mine) return NextResponse.json({}, { status: 403 });
  await sql`delete from photos where id = ${id}`;
  await deletePhoto(id);
  return NextResponse.json({ ok: true });
}
