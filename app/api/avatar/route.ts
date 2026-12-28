import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { fromUs, readBody } from '@/lib/body';
import { getT } from '@/lib/lang';
import { deleteAvatar, saveAvatar } from '@/lib/photos';

export async function POST(req: NextRequest) {
  const user = fromUs(req) && (await currentUser());
  if (!user) return NextResponse.json({}, { status: 403 });
  const t = await getT();
  const body = await readBody(req, 25 * 1024 * 1024);
  if (!body) return NextResponse.json({ error: t('That photo is over 25 MB.') }, { status: 413 });
  // A new name every time, so nobody's phone keeps showing the old picture.
  const id = randomUUID();
  try {
    await saveAvatar(id, body);
  } catch {
    return NextResponse.json({ error: t('That file isn’t a photo we can open.') }, { status: 415 });
  }
  await sql`update users set photo = ${id} where id = ${user.id}`;
  if (user.photo) await deleteAvatar(user.photo);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = fromUs(req) && (await currentUser());
  if (!user) return NextResponse.json({}, { status: 403 });
  await sql`update users set photo = null where id = ${user.id}`;
  if (user.photo) await deleteAvatar(user.photo);
  return NextResponse.json({ ok: true });
}
