import { setLang } from '@/app/actions';
import { getLang } from '@/lib/lang';
import { Tap } from './form';

/** Offers the other language, in that language. */
export async function LangSwitch({ className = 'btn-text' }: { className?: string }) {
  const other = (await getLang()) === 'es' ? 'en' : 'es';
  return (
    <form action={setLang.bind(null, other)}>
      <Tap lang={other} className={className}>{other === 'es' ? 'Ver en español' : 'See it in English'}</Tap>
    </form>
  );
}
