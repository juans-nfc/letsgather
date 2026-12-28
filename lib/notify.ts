import { generateVAPIDKeys, sendNotification } from 'web-push';
import { sql } from './db';
import { APP_URL } from './env';
import { canText, sendText } from './sms';

type Keys = { publicKey: string; privateKey: string };
let cached: Keys | undefined;

/** The push keys are made on first use and kept in the database, so there is nothing to configure. */
export async function vapidKeys(): Promise<Keys> {
  if (cached) return cached;
  await sql`insert into settings (key, value) values ('vapid', ${sql.json(generateVAPIDKeys())}) on conflict do nothing`;
  const [row] = await sql`select value from settings where key = 'vapid'`;
  return (cached = row.value as Keys);
}

export type Alert = { title: string; body: string; url: string };

/** Push to every device that turned alerts on. People who asked for texts and have no push device get a text. */
export async function notify(userIds: string[], alert: Alert) {
  if (!userIds.length) return;
  const keys = await vapidKeys();
  const subs = await sql`select * from push_subscriptions where user_id in ${sql(userIds)}`;
  const reached = new Set<string>();
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(alert),
          {
            vapidDetails: {
              subject: APP_URL.startsWith('https://') ? APP_URL : 'mailto:admin@example.com',
              ...keys,
            },
            TTL: 12 * 3600,
            timeout: 10_000,
          },
        );
        reached.add(s.user_id);
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // 404 and 410 mean the phone turned alerts off or removed the app.
        if (status === 404 || status === 410) await sql`delete from push_subscriptions where endpoint = ${s.endpoint}`;
        else console.error('[push]', status ?? error);
      }
    }),
  );
  if (!canText) return;
  const rest = userIds.filter((id) => !reached.has(id));
  if (!rest.length) return;
  const phones = await sql`select phone from users where sms_alerts and id in ${sql(rest)}`;
  await Promise.all(
    phones.map((p) =>
      sendText(p.phone, `${alert.title}. ${alert.body} ${APP_URL}${alert.url}`).catch((e) => console.error('[text]', e.message)),
    ),
  );
}
