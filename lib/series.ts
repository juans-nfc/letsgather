import type { TransactionSql } from 'postgres';
import { sql } from './db';
import { newToken } from './tokens';

export type Every = 'week' | 'two' | 'month';
export const STEP: Record<Every, string> = { week: '7 days', two: '14 days', month: '1 month' };

/** Makes sure the next two months of a repeating gathering exist. Safe to run at any time. */
export async function topUp(tx: TransactionSql, seriesId: string) {
  const [s] = await tx`
    select s.*, c.timezone, exists (select 1 from members m where m.circle_id = s.circle_id and m.user_id = s.host_id) as hosting
    from series s join circles c on c.id = s.circle_id where s.id = ${seriesId} and s.stopped_at is null for update of s`;
  if (!s) return;
  if (!s.hosting) {
    await tx`update series set stopped_at = now() where id = ${seriesId}`;
    return;
  }
  const step = STEP[s.every as Every];
  for (let n: number = s.next_n; ; n++) {
    const [at] = await tx`
      select (local_start + ${n}::int * ${step}::interval) at time zone ${s.timezone} as starts_at,
             (local_start + ${n}::int * ${step}::interval + (local_end - local_start)) at time zone ${s.timezone} as ends_at
      from series where id = ${seriesId}`;
    if (n > 0 && +at.starts_at > Date.now() + 60 * 86_400_000) {
      await tx`update series set next_n = ${n} where id = ${seriesId}`;
      return;
    }
    // Dates missed while the server was off are skipped.
    if (+at.ends_at < Date.now()) continue;
    const [g] = await tx`insert into gatherings ${tx({
      circle_id: s.circle_id, host_id: s.host_id, title: s.title, place: s.place, note: s.note, art: s.art, everyone: s.everyone,
      starts_at: at.starts_at, ends_at: at.ends_at, guest_token: newToken(12), series_id: seriesId, series_n: n,
    })} returning id`;
    await tx`insert into rsvps (gathering_id, user_id, answer) values (${g.id}, ${s.host_id}, 'in')`;
    if (!s.everyone) await tx`insert into invited (gathering_id, user_id) select ${g.id}, u from unnest(${s.invited}::uuid[]) u where exists (select 1 from users where id = u)`;
  }
}

export async function topUpAll() {
  for (const s of await sql`select id from series where stopped_at is null`) await sql.begin((tx) => topUp(tx, s.id));
}
