import path from 'node:path';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { DATA_DIR } from './env';

export const PHOTO_DIR = path.resolve(DATA_DIR, 'photos');
const AVATAR_DIR = path.resolve(DATA_DIR, 'avatars');
export const photoPath = (id: string, size: 'full' | 'thumb') => path.join(PHOTO_DIR, `${id}.${size}.webp`);
export const videoPath = (id: string) => path.join(PHOTO_DIR, `${id}.mp4`);
/** A video as it was sent, kept only until it has been converted. */
export const sourcePath = (id: string) => path.join(PHOTO_DIR, `${id}.source`);
export const avatarPath = (id: string) => path.join(AVATAR_DIR, `${id}.webp`);

const open = (input: Buffer) => sharp(input, { limitInputPixels: 80_000_000 }).rotate();

/** Re-encodes a photo in two sizes. This also turns it upright and drops hidden data such as GPS location. */
export async function savePhoto(id: string, input: Buffer) {
  const full = await open(input).resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await sharp(full.data).resize(700, 700, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74 }).toBuffer();
  await mkdir(PHOTO_DIR, { recursive: true });
  await writeFile(photoPath(id, 'full'), full.data);
  await writeFile(photoPath(id, 'thumb'), thumb);
  return { width: full.info.width, height: full.info.height };
}

export const deletePhoto = (id: string) =>
  Promise.all([photoPath(id, 'full'), photoPath(id, 'thumb'), videoPath(id), sourcePath(id)].map((file) => rm(file, { force: true })));

/** A square, cropped to the most interesting part, which is nearly always the face. */
export async function saveAvatar(id: string, input: Buffer) {
  const out = await open(input).resize(320, 320, { fit: 'cover', position: 'attention' }).webp({ quality: 82 }).toBuffer();
  await mkdir(AVATAR_DIR, { recursive: true });
  await writeFile(avatarPath(id), out);
}
export const deleteAvatar = (id: string) => rm(avatarPath(id), { force: true });
