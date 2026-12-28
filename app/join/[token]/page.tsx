import { acceptInvite } from '../../actions';
import { sql } from '@/lib/db';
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
  const title = c ? `Join ${c.name} on Let's Gather` : 'Invite link';
  return { title: { absolute: title }, openGraph: { title, description: 'See who’s around, and get together.' } };
}

export default async function Join({ params }: Props) {
  const { token } = await params;
  const c = await find(token);
  if (!c) {
    return (
      <Plain title="This link was replaced">
        <p>Ask the person who sent it for the new one.</p>
      </Plain>
    );
  }
  return (
    <Plain title={`You’re invited to ${c.name}`}>
      <GroupPicture art={c.art} className="mb-4 size-24" />
      <p className="mb-6">
        {c.owner} uses Let’s Gather to get the group together. Only people in the group can see it.
      </p>
      <form action={acceptInvite.bind(null, token)}>
        <Tap className="btn w-full">Join {c.name}</Tap>
      </form>
      <h2 className="mt-9 mb-3 text-[24px] font-extrabold">How it works</h2>
      <HowItWorks />
    </Plain>
  );
}
