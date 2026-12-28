export const APP_URL = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const DATA_DIR = process.env.DATA_DIR ?? './data';
export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: APP_URL.startsWith('https://'),
  path: '/',
} as const;
