import path from 'node:path';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { DATA_DIR } from './env';

const dir = path.resolve(DATA_DIR, 'photos');
export const photoPath = (id: string, size: 'full' | 'thumb') => path.join(dir, `${id}.${size}.webp`);

/** Re-encodes a photo in two sizes. This also turns it upright and drops hidden data such as GPS location. */
export async function savePhoto(id: string, input: Buffer) {
  const image = sharp(input, { limitInputPixels: 80_000_000 }).rotate();
  const full = await image.clone().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await sharp(full.data).resize(700, 700, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74 }).toBuffer();
  await mkdir(dir, { recursive: true });
  await writeFile(photoPath(id, 'full'), full.data);
  await writeFile(photoPath(id, 'thumb'), thumb);
  return { width: full.info.width, height: full.info.height };
}

export const deletePhoto = (id: string) =>
  Promise.all((['full', 'thumb'] as const).map((size) => rm(photoPath(id, size), { force: true })));
