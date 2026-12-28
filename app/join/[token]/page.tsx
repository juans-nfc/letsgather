import { acceptInvite } from '../../actions';
import { sql } from '@/lib/db';
import { Tap } from '@/components/form';
import { Plain } from '@/components/shell';

type Props = { params: Promise<{ token: string }> };
const find = async (token: string) =>
  (await sql`select c.name, (select u.name from members m join users u on u.id = m.user_id where m.circle_id = c.id and m.is_owner limit 1) as owner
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
      <p className="mb-6">
        {c.owner} uses Let’s Gather so the group can see who’s around, plan get-togethers and keep the photos. Only people in the circle can see it.
      </p>
      <form action={acceptInvite.bind(null, token)}>
        <Tap className="btn w-full">Join {c.name}</Tap>
      </form>
    </Plain>
  );
}
