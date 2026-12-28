import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import type { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { photoAccess } from '@/lib/auth';
import { videoPath } from '@/lib/photos';

/** Sends just the part the player asks for. iPhones refuse to play a video without this. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [video] = await sql`select id, gathering_id from photos where id::text = ${id} and kind = 'video' and status = 'ready'`;
  if (!video || !(await photoAccess(video.gathering_id))) return new Response('Not found', { status: 404 });
  const file = videoPath(video.id);
  const size = (await stat(file).catch(() => null))?.size;
  if (!size) return new Response('Not found', { status: 404 });

  const headers: Record<string, string> = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=31536000, immutable' };
  let start = 0;
  let end = size - 1;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else start = Math.max(0, size - Number(range[2]));
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length'] = String(end - start + 1);
  const stream = createReadStream(file, { start, end });
  return new Response(Readable.toWeb(stream) as ReadableStream, { status: headers['Content-Range'] ? 206 : 200, headers });
}
