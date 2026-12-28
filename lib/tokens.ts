import { createHash, randomBytes } from 'node:crypto';

export const newToken = (bytes = 24) => randomBytes(bytes).toString('base64url');
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
