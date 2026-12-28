import { readFile } from 'node:fs/promises';
import type { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { photoAccess } from '@/lib/auth';
import { photoPath } from '@/lib/photos';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [photo] = await sql`select id, gathering_id from photos where id::text = ${id}`;
  if (!photo || !(await photoAccess(photo.gathering_id))) return new Response('Not found', { status: 404 });
  try {
    const file = await readFile(photoPath(photo.id, req.nextUrl.searchParams.has('thumb') ? 'thumb' : 'full'));
    return new Response(new Uint8Array(file), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=31536000, immutable' },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
