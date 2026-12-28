import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { notify, vapidKeys } from '@/lib/notify';

export async function GET() {
  if (!(await currentUser())) return NextResponse.json({}, { status: 401 });
  return NextResponse.json({ key: (await vapidKeys()).publicKey });
}

// The browsers' own push services. Anything else could point our server at a private address.
const services = /(^|\.)(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({}, { status: 401 });
  const { endpoint, keys } = await req.json().catch(() => ({}));
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return NextResponse.json({}, { status: 400 });
  }
  if (url.protocol !== 'https:' || url.port || !services.test(url.hostname) || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') {
    return NextResponse.json({}, { status: 400 });
  }
  const added = await sql`
    insert into push_subscriptions (endpoint, user_id, p256dh, auth) values (${endpoint}, ${user.id}, ${keys.p256dh}, ${keys.auth})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth
    returning (xmax = 0) as fresh`;
  if (added[0].fresh) await notify([user.id], (t) => ({ title: t('Alerts are on'), body: t('This is what they look like.'), url: '/' }));
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({}, { status: 401 });
  const { endpoint } = await req.json().catch(() => ({}));
  await sql`delete from push_subscriptions where endpoint = ${String(endpoint)} and user_id = ${user.id}`;
  return NextResponse.json({ ok: true });
}
