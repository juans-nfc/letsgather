import Link from 'next/link';
import { Plain } from '@/components/shell';

export default function NotFound() {
  return <Plain title="We can’t find that"><p className="mb-5">It may have been removed, or it belongs to a circle you’re not in.</p><Link href="/" className="btn w-full">Go to this week</Link></Plain>;
}
