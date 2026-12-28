import sharp from 'sharp';
import { gatheringByLink } from '@/lib/auth';
import { cardSvg } from '@/components/art';

/** The picture that shows up next to the link in a text message. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const g = await gatheringByLink((await params).token);
  if (!g) return new Response('Not found', { status: 404 });
  const png = await sharp(Buffer.from(cardSvg(g.art))).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
}
