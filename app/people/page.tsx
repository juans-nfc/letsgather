import { leaveCircle, removeMember, resetInvite, saveGroup, saveNickname, saveProfile, signOut, switchCircle } from '../actions';
import { requireMember } from '@/lib/auth';
import { sql } from '@/lib/db';
import { APP_URL } from '@/lib/env';
import { getT } from '@/lib/lang';
import { canText } from '@/lib/sms';
import { fullDay } from '@/lib/time';
import { Alerts } from '@/components/alerts';
import { AvatarPicker } from '@/components/avatar-picker';
import { ArtPicker, ProfileFields } from '@/components/fields';
import { Form, Tap } from '@/components/form';
import { GroupPicture } from '@/components/group';
import { LangSwitch } from '@/components/lang-switch';
import { titled } from '@/components/rich';
import { Share } from '@/components/share';
import { Dot, Shell } from '@/components/shell';

export const generateMetadata = titled('People');

export default async function People() {
  const { user, circle, circles, all } = await requireMember();
  const t = await getT();
  const members = all ? [] : await sql`select u.id, u.name, u.photo, u.birth_month, u.birth_day, m.is_owner from members m join users u on u.id = m.user_id
    where m.circle_id = ${circle.id} order by u.name`;
  const runs = members.find((m) => m.is_owner);
  const feed = `${APP_URL}/feed/${user.feed_token}.ics`;
  const birthday = (m: number, d: number) => fullDay(`2024-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t);
  return (
    <Shell title={t('People')} tab="/people">
      {all ? (
        <section className="border-b-2 border-ink py-5">
          <h2 className="mb-3 text-[20px] font-bold">{t('Whose people do you want to see?')}</h2>
          <ul className="flex flex-col gap-3">
            {circles.map((c) => (
              <li key={c.id}>
                <form action={switchCircle.bind(null, c.id, '/people')}>
                  <Tap className="flex w-full items-center gap-4 rounded-2xl border-2 border-ink p-3 text-left hover:bg-sun/30">
                    <GroupPicture art={c.art} className="size-16" />
                    <span><strong className="block text-[20px] leading-tight">{c.name}</strong>{c.size === 1 ? t('Just you') : t('{n} people', { n: c.size })}</span>
                  </Tap>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <section className="border-b-2 border-ink py-5">
            <ul className="mb-4">
              {members.map((m) => (
                <li key={m.id} className="flex min-h-15 items-center gap-3">
                  <Dot id={m.id} name={m.name} photo={m.photo} />
                  <p className="flex-1 leading-tight">
                    <strong>{m.id === user.id ? t('{name} (you)', { name: m.name }) : m.name}</strong>
                    {m.birth_month && <><br /><span className="text-[15px] text-soft">{t('Birthday {day}', { day: birthday(m.birth_month, m.birth_day) })}</span></>}
                  </p>
                  {circle.is_owner && m.id !== user.id && (
                    <form action={removeMember.bind(null, m.id)}><Tap className="btn-text text-soft!" aria-label={t('Remove {name}', { name: m.name })} confirm={t('Remove {name} from {group}? The invite link will change too.', { name: m.name, group: circle.name })}>{t('Remove')}</Tap></form>
                  )}
                </li>
              ))}
            </ul>
            <Share url={`${APP_URL}/join/${circle.invite_token}`} text={t('Join {group} on Let’s Gather, so we can see who’s free and get together.', { group: circle.real_name })}>{t('Invite someone to {group}', { group: circle.name })}</Share>
            {circle.is_owner && (
              <form action={resetInvite}><Tap className="btn-text mt-1" confirm={t('Make a new link? The old one stops working.')}>{t('Replace the invite link')}</Tap></form>
            )}
          </section>

          <section id="group" className="scroll-mt-4 border-b border-rule py-5">
            <div className="mb-4 flex items-center gap-4">
              <GroupPicture art={circle.art} className="size-20" />
              <div>
                <h2 className="text-[20px] leading-tight font-bold">{circle.real_name}</h2>
                <p>{circle.nickname ? t('You call it {name}', { name: circle.nickname }) : circle.is_owner ? t('You run this group') : t('{name} runs this group', { name: runs?.name ?? t('someone') })}</p>
              </div>
            </div>
            {circle.is_owner && (
              <details>
                <summary className="btn-text">{t('Change the name or picture')}</summary>
                <Form action={saveGroup} done={t('Saved for everyone.')} className="mt-2 mb-5 flex flex-col gap-4">
                  <div><label htmlFor="group-name">{t('Group name')}</label><p className="text-[16px] text-soft">{t('Everyone in the group sees this.')}</p><input id="group-name" name="circle" defaultValue={circle.real_name} maxLength={40} required className="mt-1.5" /></div>
                  <ArtPicker legend={t('Group picture')} value={circle.art} />
                  <button className="btn">{t('Save for everyone')}</button>
                </Form>
              </details>
            )}
            <details>
              <summary className="btn-text">{circle.nickname ? t('Change your nickname for it') : t('Give it a nickname only you see')}</summary>
              <Form action={saveNickname} done={t('Saved.')} className="mt-2 mb-4 flex flex-col gap-3">
                <div><label htmlFor="nickname">{t('Your nickname for {group}', { group: circle.real_name })}</label><p className="text-[16px] text-soft">{t('Leave it empty to use the real name.')}</p><input id="nickname" name="nickname" defaultValue={circle.nickname ?? ''} maxLength={40} className="mt-1.5" /></div>
                <button className="btn">{t('Save')}</button>
              </Form>
            </details>
          </section>
        </>
      )}

      <section className="border-b border-rule py-5">
        <h2 className="mb-3 text-[20px] font-bold">{t('You')}</h2>
        <AvatarPicker has={Boolean(user.photo)}><Dot id={user.id} name={user.name} photo={user.photo} big /></AvatarPicker>
        <Form action={saveProfile} done={t('Saved.')} className="flex flex-col gap-4">
          <ProfileFields name={user.name} month={user.birth_month} day={user.birth_day} />
          {canText && (
            <label className="flex min-h-11 items-center gap-3 font-normal!">
              <input type="checkbox" name="sms" defaultChecked={user.sms_alerts} className="size-6 flex-none accent-blue" />
              {t('Text me alerts when this phone can’t show them. Message and data rates may apply. Reply STOP to end.')}
            </label>
          )}
          <button className="btn-line">{t('Save')}</button>
        </Form>
      </section>

      <section className="border-b border-rule py-5">
        <h2 className="mb-2.5 text-[20px] font-bold">{t('Alerts')}</h2>
        <p className="mb-3">{t('Know when someone’s free, or when you’re invited.')}</p>
        <Alerts />
      </section>

      <section className="border-b border-rule py-5">
        <h2 className="mb-2.5 text-[20px] font-bold">{t('Your calendar')}</h2>
        <p className="mb-3">{t('Subscribe once and every gathering shows up in your phone’s calendar.')}</p>
        <a href={feed.replace(/^https?/, 'webcal')} className="btn-line w-full">{t('Subscribe')}</a>
        <details className="mt-2"><summary className="btn-text">{t('Google Calendar or another app')}</summary><p className="mt-1">{t('Add a calendar from this web address. Keep it private:')} <span className="select-all font-semibold">{feed}</span></p></details>
      </section>

      <section className="py-5">
        <LangSwitch />
        <form action={signOut}><Tap className="btn-text">{t('Sign out')}</Tap></form>
        {!all && <form action={leaveCircle}><Tap className="btn-text text-red!" confirm={t('Leave {group}? You’ll need a new invite to come back.', { group: circle.name })}>{t('Leave {group}', { group: circle.name })}</Tap></form>}
      </section>
    </Shell>
  );
}
