import { createCircle, leaveCircle, removeMember, renameCircle, resetInvite, saveProfile, signOut } from '../actions';
import { requireMember } from '@/lib/auth';
import { sql } from '@/lib/db';
import { APP_URL } from '@/lib/env';
import { canText } from '@/lib/sms';
import { Alerts } from '@/components/alerts';
import { ProfileFields } from '@/components/fields';
import { Form, Tap, ZoneField } from '@/components/form';
import { Share } from '@/components/share';
import { Dot, Shell } from '@/components/shell';

export const metadata = { title: 'People' };

const birthday = (m: number, d: number) => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(Date.UTC(2024, m - 1, d));

export default async function People() {
  const { user, circle } = await requireMember();
  const members = await sql`select u.id, u.name, u.birth_month, u.birth_day, m.is_owner from members m join users u on u.id = m.user_id
    where m.circle_id = ${circle.id} order by u.name`;
  const feed = `${APP_URL}/feed/${user.feed_token}.ics`;
  return (
    <Shell title="People" over={circle.name} tab="/people">
      <section className="border-b-2 border-ink py-5">
        <ul className="mb-4">
          {members.map((m) => (
            <li key={m.id} className="flex min-h-14 items-center gap-3">
              <Dot id={m.id} name={m.name} />
              <p className="flex-1 leading-tight">
                <strong>{m.id === user.id ? `${m.name} (you)` : m.name}</strong>
                {m.birth_month && <><br /><span className="text-[15px] text-soft">Birthday {birthday(m.birth_month, m.birth_day)}</span></>}
              </p>
              {circle.is_owner && m.id !== user.id && (
                <form action={removeMember.bind(null, m.id)}><Tap className="btn-text text-soft!" aria-label={`Remove ${m.name}`} confirm={`Remove ${m.name} from ${circle.name}? The invite link will change too.`}>Remove</Tap></form>
              )}
            </li>
          ))}
        </ul>
        <Share url={`${APP_URL}/join/${circle.invite_token}`} text={`Join ${circle.name} on Let’s Gather, so we can see who’s around.`}>Invite someone to {circle.name}</Share>
        {circle.is_owner && (
          <form action={resetInvite}><Tap className="btn-text mt-1" confirm="Make a new link? The old one stops working.">Replace the invite link</Tap></form>
        )}
      </section>

      <section className="border-b border-rule py-5">
        <h2 className="mb-2.5 text-[20px] font-bold">Alerts</h2>
        <p className="mb-3">Know when someone’s around, or when you’re invited.</p>
        <Alerts />
      </section>

      <section className="border-b border-rule py-5">
        <h2 className="mb-2.5 text-[20px] font-bold">Your calendar</h2>
        <p className="mb-3">Subscribe once and every gathering shows up in your phone’s calendar.</p>
        <a href={feed.replace(/^https?/, 'webcal')} className="btn-line w-full">Subscribe</a>
        <details className="mt-2"><summary className="btn-text">Google Calendar or another app</summary><p className="mt-1">Add a calendar from this web address. Keep it private: <span className="select-all font-semibold">{feed}</span></p></details>
      </section>

      <section className="border-b border-rule py-5">
        <h2 className="mb-3 text-[20px] font-bold">You</h2>
        <Form action={saveProfile} done="Saved." className="flex flex-col gap-4">
          <ProfileFields name={user.name} month={user.birth_month} day={user.birth_day} />
          {canText && (
            <label className="flex min-h-11 items-center gap-3 font-normal!">
              <input type="checkbox" name="sms" defaultChecked={user.sms_alerts} className="size-6 flex-none accent-blue" />
              Text me alerts when this phone can’t show them. Message and data rates may apply. Reply STOP to end.
            </label>
          )}
          <button className="btn-line">Save</button>
        </Form>
      </section>

      <section className="py-5">
        {circle.is_owner && (
          <details>
            <summary className="btn-text">Rename this circle</summary>
            <Form action={renameCircle} done="Saved." className="mt-2 mb-4 flex flex-col gap-3">
              <div><label htmlFor="rename">Circle name</label><input id="rename" name="circle" defaultValue={circle.name} maxLength={40} required className="mt-1.5" /></div>
              <button className="btn">Save</button>
            </Form>
          </details>
        )}
        <details>
          <summary className="btn-text">Start another circle</summary>
          <Form action={createCircle} className="mt-2 mb-4 flex flex-col gap-3">
            <div><label htmlFor="circle">Circle name</label><input id="circle" name="circle" placeholder="Close friends" maxLength={40} required className="mt-1.5" /></div>
            <ZoneField />
            <button className="btn">Create</button>
          </Form>
        </details>
        <form action={signOut}><Tap className="btn-text">Sign out</Tap></form>
        <form action={leaveCircle}><Tap className="btn-text text-red!" confirm={`Leave ${circle.name}? You’ll need a new invite to come back.`}>Leave {circle.name}</Tap></form>
      </section>
    </Shell>
  );
}
