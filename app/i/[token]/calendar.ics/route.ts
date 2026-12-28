import { gatheringByLink } from '@/lib/auth';
import { calendar, icsResponse } from '@/lib/ics';

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const g = await gatheringByLink((await params).token);
  if (!g) return new Response('Not found', { status: 404 });
  return icsResponse(calendar(g.title, [{ ...g, path: `/i/${g.guest_token}` }]), 'gathering.ics');
}
