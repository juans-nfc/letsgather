import { readFile } from 'node:fs/promises';
import { sql } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { avatarPath } from '@/lib/photos';

/** Your own picture, and those of people who share a group with you. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await currentUser();
  const [ok] = me ? await sql`select u.photo from users u where u.photo::text = ${id} and (u.id = ${me.id} or exists (
    select 1 from members a join members b on b.circle_id = a.circle_id where a.user_id = ${me.id} and b.user_id = u.id))` : [];
  const file = ok && (await readFile(avatarPath(ok.photo)).catch(() => null));
  if (!file) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(file), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=31536000, immutable' } });
}
