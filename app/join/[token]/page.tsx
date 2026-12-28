import { acceptInvite } from '../../actions';
import { sql } from '@/lib/db';
import { getT } from '@/lib/lang';
import { Tap } from '@/components/form';
import { GroupPicture } from '@/components/group';
import { HowItWorks } from '@/components/scenes';
import { Plain } from '@/components/shell';

type Props = { params: Promise<{ token: string }> };
const find = async (token: string) =>
  (await sql`select c.name, c.art, (select u.name from members m join users u on u.id = m.user_id where m.circle_id = c.id and m.is_owner limit 1) as owner
    from circles c where invite_token = ${token}`)[0];

export async function generateMetadata({ params }: Props) {
  const c = await find((await params).token);
  const t = await getT();
  const title = c ? t('Join {group} on Let’s Gather', { group: c.name }) : t('This link was replaced');
  return { title: { absolute: title }, openGraph: { title, description: t('See who’s free, and get together.') } };
}

export default async function Join({ params }: Props) {
  const { token } = await params;
  const c = await find(token);
  const t = await getT();
  if (!c) return <Plain title={t('This link was replaced')}><p>{t('Ask the person who sent it for the new one.')}</p></Plain>;
  return (
    <Plain title={t('You’re invited to {group}', { group: c.name })}>
      <GroupPicture art={c.art} className="mb-4 size-24" />
      <p className="mb-6">{t('{name} uses Let’s Gather to get the group together. Only people in the group can see it.', { name: c.owner })}</p>
      <form action={acceptInvite.bind(null, token)}><Tap className="btn w-full">{t('Join {group}', { group: c.name })}</Tap></form>
      <h2 className="mt-9 mb-3 text-[24px] font-extrabold">{t('How it works')}</h2>
      <HowItWorks />
    </Plain>
  );
}
