import { mkdir, open, rm, statfs } from 'node:fs/promises';
import { after, NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { photoAccess } from '@/lib/auth';
import { fromUs, readBody } from '@/lib/body';
import type { Key } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { PHOTO_DIR, sourcePath } from '@/lib/photos';
import { convertWaiting, videoFormat } from '@/lib/videos';

const MAX = 500 * 1024 * 1024;
const PIECE = 9 * 1024 * 1024;

/** Step 1: say how big the video is and get an id for it. */
export async function POST(req: NextRequest) {
  const t = await getT();
  const fail = (error: Key, status: number) => NextResponse.json({ error: t(error) }, { status });
  const gatheringId = req.nextUrl.searchParams.get('g') ?? '';
  const size = Number(req.nextUrl.searchParams.get('size'));
  const who = fromUs(req) && (await photoAccess(gatheringId));
  if (!who) return fail('Sign in or answer the invitation first.', 403);
  if (!Number.isSafeInteger(size) || size < 100) return fail('That file isn’t a video we can open.', 415);
  if (size > MAX) return fail('That video is over 500 MB. Send a shorter one.', 413);
  const [n] = await sql`select (select count(*) from photos where gathering_id = ${gatheringId})::int as album,
    (select count(*) from uploads where user_id is not distinct from ${who.userId} and rsvp_id is not distinct from ${who.rsvpId})::int as open`;
  if (n.album >= 1000 || n.open >= 20) return fail('This album is full.', 409);
  await mkdir(PHOTO_DIR, { recursive: true });
  const disk = await statfs(PHOTO_DIR);
  // Room for the original, the converted copy, and a gigabyte to spare.
  if (disk.bavail * disk.bsize < size * 2 + 1024 ** 3) return fail('The server is out of space. Tell the person who runs it.', 507);
  const [row] = await sql`insert into uploads ${sql({ gathering_id: gatheringId, user_id: who.userId, rsvp_id: who.rsvpId, size })} returning id`;
  return NextResponse.json({ id: row.id });
}

/** Step 2, repeated: one piece of the file. The answer says how much has arrived, so a lost reply is harmless. */
export async function PUT(req: NextRequest) {
  const t = await getT();
  const fail = (error: Key, status: number) => NextResponse.json({ error: t(error) }, { status });
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const at = Number(req.nextUrl.searchParams.get('at'));
  const [up] = await sql`select id, gathering_id, user_id, rsvp_id, size::float8 as size, received::float8 as received from uploads where id::text = ${id}`;
  const who = up && fromUs(req) && (await photoAccess(up.gathering_id));
  if (!who || who.userId !== up.user_id || who.rsvpId !== up.rsvp_id) return fail('Sign in or answer the invitation first.', 403);
  if (at !== up.received) return NextResponse.json({ received: up.received });
  const piece = await readBody(req, PIECE);
  if (!piece?.length || at + piece.length > up.size) return fail('That file isn’t a video we can open.', 413);

  const file = sourcePath(up.id);
  const handle = await open(file, at === 0 ? 'w' : 'r+');
  try {
    await handle.write(piece, 0, piece.length, at);
  } finally {
    await handle.close();
  }
  if (at === 0 && !(await videoFormat(file))) {
    await sql`delete from uploads where id = ${up.id}`;
    await rm(file, { force: true });
    return fail('That file isn’t a video we can open.', 415);
  }
  const received = at + piece.length;
  const moved = await sql`update uploads set received = ${received} where id = ${up.id} and received = ${at} returning 1`;
  if (!moved.length || received < up.size) return NextResponse.json({ received });

  await sql.begin(async (tx) => {
    const gone = await tx`delete from uploads where id = ${up.id} returning 1`;
    if (gone.length) await tx`insert into photos ${tx({ id: up.id, gathering_id: up.gathering_id, user_id: up.user_id, rsvp_id: up.rsvp_id, width: 0, height: 0, kind: 'video', status: 'processing' })}`;
  });
  after(() => convertWaiting().catch((e) => console.error('[video]', e)));
  return NextResponse.json({ received, done: true });
}
