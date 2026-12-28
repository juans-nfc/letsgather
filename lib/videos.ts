import { execFile } from 'node:child_process';
import { open, rm } from 'node:fs/promises';
import { promisify } from 'node:util';
import { sql } from './db';
import { deletePhoto, savePhoto, sourcePath, videoPath } from './photos';

const run = promisify(execFile);
const MAX_MINUTES = 10;

/** Which reader to use, from the file's first bytes. Naming it stops a disguised playlist from being opened. */
export async function videoFormat(file: string): Promise<'mov' | 'matroska' | null> {
  const handle = await open(file);
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(12), 0, 12, 0);
    if (bytesRead < 12) return null;
    if (buffer.toString('latin1', 4, 8) === 'ftyp') return 'mov';
    if (buffer.readUInt32BE(0) === 0x1a45dfa3) return 'matroska';
    return null;
  } finally {
    await handle.close();
  }
}

/** Phones record in formats other phones can't play, so everything becomes the one kind that works everywhere. */
async function convert(id: string) {
  const source = sourcePath(id);
  const format = await videoFormat(source);
  if (!format) throw new Error('not a video');
  const input = ['-protocol_whitelist', 'file', '-f', format, '-i', source];
  const probe = await run('ffprobe', ['-v', 'error', ...input, '-show_entries', 'format=duration', '-of', 'csv=p=0'], { timeout: 60_000 });
  const seconds = Number(probe.stdout.trim());
  if (!(seconds > 0) || seconds > MAX_MINUTES * 60 + 5) throw new Error(`length ${probe.stdout.trim()}`);
  await run('nice', ['-n', '10', 'ffmpeg', '-nostdin', '-v', 'error', '-y', ...input,
    '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1',
    '-vf', 'scale=1280:1280:force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p', '-fpsmax', '30',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-threads', '2',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart', videoPath(id)], { timeout: 45 * 60_000 });
  const still = await run('ffmpeg', ['-nostdin', '-v', 'error', '-ss', String(Math.min(1, seconds / 2)), '-i', videoPath(id),
    '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], { encoding: 'buffer', maxBuffer: 40_000_000, timeout: 60_000 });
  return savePhoto(id, still.stdout);
}

const shared = globalThis as unknown as { lgConverting?: boolean };

/** Converts waiting videos one at a time, so the server stays quick. Also picks up where it left off after a restart. */
export async function convertWaiting() {
  if (shared.lgConverting) return;
  shared.lgConverting = true;
  try {
    for (;;) {
      const [next] = await sql`select id from photos where status = 'processing' order by created_at limit 1`;
      if (!next) return;
      try {
        const size = await convert(next.id);
        const kept = await sql`update photos set status = 'ready', width = ${size.width}, height = ${size.height} where id = ${next.id} returning 1`;
        if (!kept.length) await deletePhoto(next.id); // removed while it was converting
      } catch (error) {
        console.error('[video]', next.id, (error as Error).message.slice(0, 500));
        await deletePhoto(next.id);
        await sql`update photos set status = 'failed' where id = ${next.id}`;
      }
      await rm(sourcePath(next.id), { force: true });
    }
  } finally {
    shared.lgConverting = false;
  }
}
