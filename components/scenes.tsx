import type { Key } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { garland, sceneOf } from './art';
import { DO, skyOf, street, type TimeOfDay } from './pictures';

export function Street({ time, className = 'h-[170px]' }: { time: TimeOfDay; className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <svg viewBox="0 0 800 220" aria-hidden="true" className="absolute left-1/2 h-full w-auto max-w-none -translate-x-1/2 overflow-visible" style={{ aspectRatio: '800 / 220' }} dangerouslySetInnerHTML={{ __html: street(time) }} />
    </div>
  );
}
export { skyOf };

export function Picture({ name, className }: { name: keyof typeof DO; className?: string }) {
  return <svg viewBox="0 0 160 112" aria-hidden="true" className={className} dangerouslySetInnerHTML={{ __html: DO[name] }} />;
}

export function ArtSvg({ art, className }: { art: string; className?: string }) {
  return <svg viewBox="40 0 310 250" aria-hidden="true" className={className} dangerouslySetInnerHTML={{ __html: sceneOf(art).svg }} />;
}

/** The party picture with its garland: guests see it on the invitation, members on the gathering. */
export function PartyHero({ art, title, children, top }: { art: string; title: string; children: React.ReactNode; top?: React.ReactNode }) {
  const s = sceneOf(art);
  return (
    <header className="relative overflow-hidden pt-[env(safe-area-inset-top)] text-center font-party text-white" style={{ background: s.sky }}>
      {top}
      <div className="relative">
        <svg aria-hidden="true" className="absolute inset-x-0 top-0 h-[110px] w-full">
          <defs><pattern id="garland" width="390" height="110" patternUnits="userSpaceOnUse" dangerouslySetInnerHTML={{ __html: garland }} /></defs>
          <rect width="100%" height="110" fill="url(#garland)" />
        </svg>
        <div className="relative mx-auto max-w-xl px-5 pt-[122px]">
          <h1 className="text-[clamp(38px,12vw,60px)] leading-[0.98] font-extrabold">{title}</h1>
          <div className="mt-3 text-[20px] leading-snug font-bold">{children}</div>
        </div>
      </div>
      <div className="relative mt-3">
        <div className="absolute inset-x-[-10%] bottom-0 h-[70px] rounded-t-[50%]" style={{ background: s.ground }} />
        <svg viewBox="0 0 390 250" aria-hidden="true" className="relative mx-auto block h-[230px] w-full max-w-[390px]" dangerouslySetInnerHTML={{ __html: s.svg }} />
      </div>
    </header>
  );
}

const steps = [
  { pic: 'free', bg: 'bg-sun text-ink', title: 'Say you’re free', text: 'One tap tells your people you’re up for something, or that they can come to your place.' },
  { pic: 'plan', bg: 'bg-[#5a2ca0] text-white', title: 'Make a plan', text: 'Pick a day and send an illustrated invitation. Everyone answers with one tap.' },
  { pic: 'photos', bg: 'bg-[#0b7f86] text-white', title: 'Keep the memories', text: 'Everyone’s photos from that day end up in one album.' },
] as const satisfies { pic: string; bg: string; title: Key; text: Key }[];

export async function HowItWorks() {
  const t = await getT();
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((s) => (
        <li key={s.title} className={`grid grid-cols-[116px_minmax(0,1fr)] items-center gap-4 rounded-2xl p-4 ${s.bg}`}>
          <Picture name={s.pic} className="w-full" />
          <div>
            <h3 className="text-[20px] leading-tight font-extrabold">{t(s.title)}</h3>
            <p className="mt-1 text-[16px]">{t(s.text)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
