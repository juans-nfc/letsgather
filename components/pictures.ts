import type { Key } from '@/lib/i18n';

/** App illustrations. Like art.ts, nothing a person types ever goes in here. */

const house = (x: number, w: number, h: number, wall: string, side: string, roof: string, lit: string) => {
  const y = 190 - h;
  return `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${wall}"/><path d="M${x + w * 0.72} ${y}h${w * 0.28}v${h}h-${w * 0.28}z" fill="${side}"/>
<path d="M${x - 10} ${y + 4}L${x + w / 2} ${y - w * 0.42}L${x + w + 10} ${y + 4}z" fill="${roof}"/>
<path d="M${x + w * 0.14} ${y + 18}h${w * 0.24}v20h-${w * 0.24}zM${x + w * 0.6} ${y + 18}h${w * 0.24}v20h-${w * 0.24}z" fill="${lit}"/>
<path d="M${x + w * 0.38} 190v-34q${w * 0.12}-14 ${w * 0.24} 0v34z" fill="${roof}"/>`;
};
const tree = (x: number, s: number, leaf: string, shade: string) =>
  `<path d="M${x - 4 * s} 192v-${46 * s}h${8 * s}v${46 * s}z" fill="#5b3420"/><circle cx="${x}" cy="${192 - 62 * s}" r="${30 * s}" fill="${leaf}"/><path d="M${x + 6 * s} ${192 - 91 * s}a${30 * s} ${30 * s} 0 0 1 0 ${58 * s}q${16 * s}-${28 * s} 0-${58 * s}z" fill="${shade}"/>`;
const figure = (x: number, skin: string, top: string, hair: string, wave = false) =>
  `<path d="M${x - 8} 204v-20h6v20zM${x + 2} 204v-20h6v20z" fill="#1b1b1f"/><path d="M${x - 11} 188v-20q0-12 11-12t11 12v20z" fill="${top}"/>
<path d="M${x + 9} 164l${wave ? '12-16' : '7 16'}" stroke="${top}" stroke-width="6" stroke-linecap="round"/><path d="M${x - 9} 164l-7 16" stroke="${top}" stroke-width="6" stroke-linecap="round"/>
<circle cx="${x}" cy="145" r="9.500" fill="${skin}"/><path d="M${x - 10} 145q0-12 10-12t10 12q-10-6-20 0z" fill="${hair}"/>`;

export type TimeOfDay = 'morning' | 'day' | 'evening' | 'night';
export const timeOfDay = (hour: number): TimeOfDay => (hour < 5 || hour >= 20 ? 'night' : hour < 11 ? 'morning' : hour < 16 ? 'day' : 'evening');

const skies = {
  morning: { sky: '#1f78ad', far: '#3f98c8', hill: '#2f8f6b', ground: '#1f6e4f', lit: '#d6f0ff', orb: '<circle cx="560" cy="86" r="30" fill="#ffd23f"/>' },
  day: { sky: '#1f63cf', far: '#4a89e3', hill: '#37995a', ground: '#247a43', lit: '#d6f0ff', orb: '<circle cx="570" cy="50" r="28" fill="#ffd23f"/>' },
  evening: { sky: '#c33f22', far: '#e2683a', hill: '#8c2a3c', ground: '#5f1b34', lit: '#ffd23f', orb: '<circle cx="555" cy="104" r="36" fill="#ffc24a"/>' },
  night: { sky: '#17225f', far: '#26357f', hill: '#1f4a5c', ground: '#143544', lit: '#ffd23f', orb: '<path d="M566 28a28 28 0 1 0 22 44 24 24 0 0 1-22-44z" fill="#fff4cf"/><g fill="#fff"><circle cx="210" cy="30" r="2.500"/><circle cx="300" cy="18" r="2"/><circle cx="420" cy="34" r="2.500"/><circle cx="480" cy="14" r="2"/><circle cx="150" cy="60" r="2"/><circle cx="640" cy="50" r="2.500"/></g>' },
};
export const skyOf = (t: TimeOfDay) => skies[t].sky;

/** The street along the top of every page. The middle 500 units are what a phone shows. */
export function street(t: TimeOfDay) {
  const s = skies[t];
  const bulbs = Array.from({ length: 9 }, (_, i) => {
    const k = (i + 0.5) / 9;
    return `<circle cx="${(322 + k * 158).toFixed(0)}" cy="${(120 + 4 * k * (1 - k) * 24 + 5).toFixed(0)}" r="4.500" fill="${['#ffd23f', '#fff', '#ff7a9c'][i % 3]}"/>`;
  }).join('');
  // The same block repeats on both sides, so the street fills any screen. Only the middle one has the people.
  const land = (color: string, d: string) => [-1600, -800, 0, 800, 1600].map((x) => `<path transform="translate(${x} 0)" d="${d}" fill="${color}"/>`).join('');
  const block = (x: number, middle: boolean) => `<g transform="translate(${x} 0)">
${tree(60, 1, '#2c7a4b', '#1f5f39')}${house(96, 78, 62, '#f4d9b0', '#ddb985', '#7a2f24', s.lit)}
${tree(206, 1.1, '#3a9a5f', '#2a7a49')}${house(240, 84, 74, '#ff8f6b', '#e06f4c', '#4a1c30', s.lit)}
${middle ? '' : tree(372, 0.9, '#2c7a4b', '#1f5f39') + tree(428, 1.1, '#3a9a5f', '#2a7a49')}
${house(478, 88, 70, '#ffd877', '#e6b84c', '#17457a', s.lit)}${tree(596, 1.15, '#3a9a5f', '#2a7a49')}
${house(630, 80, 60, '#8fd3cf', '#66b3ae', '#5a2ca0', s.lit)}${tree(744, 1, '#2c7a4b', '#1f5f39')}</g>`;
  return `${s.orb}${land(s.far, 'M-1 150Q130 92 270 130T530 120Q680 108 801 150V221H-1z')}${land(s.hill, 'M-1 170Q200 136 400 164Q600 186 801 170V221H-1z')}
${[-1600, -800, 0, 800, 1600].map((x) => block(x, x === 0)).join('')}
${land(s.ground, 'M-1 187Q200 180 400 188Q600 194 801 187V221H-1z')}
<path d="M322 120Q401 168 480 120" stroke="#1b1b1f" stroke-width="2" fill="none"/>${bulbs}
<path d="M366 190h70M376 190v14M426 190v14" stroke="#6b3a1c" stroke-width="7" stroke-linecap="round"/><path d="M384 186v-8h10v8zM408 186a8 6 0 0 1 16 0z" fill="#fff"/>
${figure(348, '#c68254', '#ffd23f', '#2a1a14', true)}${figure(454, '#e0a57c', '#de2a64', '#4a2616')}${figure(401, '#8d5a3a', '#fff', '#1b1b1f')}`;
}

/** Pictures for the four things you can do. Drawn in a 160 by 110 box. */
export const DO = {
  free: `<circle cx="80" cy="60" r="46" fill="#ffb01f"/><path d="M38 112q2-38 42-38t42 38z" fill="#1f3fd1"/><path d="M112 88l24-38" stroke="#1f3fd1" stroke-width="15" stroke-linecap="round"/><circle cx="138" cy="45" r="9" fill="#c68254"/>
<path d="M72 62h16v16q-8 7-16 0z" fill="#a96a42"/><ellipse cx="80" cy="46" rx="20" ry="23" fill="#c68254"/><path d="M58 46c-4-28 10-32 23-32s26 6 21 32q-6-14-12-16-12 6-24 0-6 4-8 16z" fill="#2a1a14"/>
<circle cx="72" cy="48" r="2.500" fill="#2a1a14"/><circle cx="88" cy="48" r="2.500" fill="#2a1a14"/><path d="M71 56q9 9 18 0z" fill="#fff"/><path d="M146 26l6-8M152 38l9-3M136 24l0-10" stroke="#1b1b1f" stroke-width="3.500" stroke-linecap="round"/>`,
  host: `<path d="M0 100q80-20 160 0v12H0z" fill="#7a1238"/><path d="M34 52h92v54H34z" fill="#ffe3b8"/><path d="M100 52h26v54h-26z" fill="#eec48a"/><path d="M22 56l58-44 58 44z" fill="#4a1230"/><path d="M106 18h13v20l-13-10z" fill="#4a1230"/>
<path d="M66 106V74q14-14 28 0v32z" fill="#ffc93c"/><path d="M66 106V74l-13 5v27z" fill="#8a4d26"/><path d="M42 64h14v13H42zM104 64h14v13h-14z" fill="#ffc93c"/><path d="M58 106h44l12 6H46z" fill="#ffc93c" opacity=".6"/>
<path d="M112 16q-8-8 0-14" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="80" cy="40" r="6" fill="#ffc93c"/>`,
  ask: `<path d="M14 22q0-12 12-12h64q12 0 12 12v32q0 12-12 12H48L30 82V66h-4q-12 0-12-12z" fill="#fff"/><path d="M70 54q0-11 11-11h56q11 0 11 11v28q0 11-11 11h-4v14l-17-14H81q-11 0-11-11z" fill="#ffd23f"/>
<path d="M48 30q0-9 10-9t10 8q0 6-6 9-4 2-4 6" stroke="#0b7f86" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="58" cy="54" r="4" fill="#0b7f86"/><g fill="#1b1b1f"><circle cx="93" cy="68" r="5"/><circle cx="109" cy="68" r="5"/><circle cx="125" cy="68" r="5"/></g>`,
  plan: `<path d="M26 44l54-32 54 32v60H26z" fill="#3d1c73"/><path d="M40 14h80v66H40z" fill="#fff"/><path d="M40 14h80v18H40z" fill="#ff5d8f"/><g fill="#5a2ca0"><path d="M52 42h11v10H52zM75 42h11v10H75zM98 42h11v10H98zM52 60h11v10H52z"/></g><path d="M71 57h19v17H71z" fill="#ffc93c"/>
<path d="M26 44l54 38 54-38v62H26z" fill="#b18ae8"/><path d="M26 106l42-32 12 8 12-8 42 32z" fill="#9468d6"/><g fill="#ffc93c"><circle cx="16" cy="24" r="4"/><circle cx="146" cy="30" r="5"/><path d="M138 8l8 3-5 6zM12 52l8 2-5 6z"/></g>`,
  photos: `<path d="M24 26l62-14 16 70-62 14z" fill="#fff"/><path d="M32 32l48-11 10 43-48 11z" fill="#4fb3e8"/><path d="M39 63l14-19 12 11 9-10 14 14-48 12z" fill="#247a43"/><path d="M74 30l64 9-10 70-64-9z" fill="#fff"/><path d="M81 38l49 7-6 43-49-7z" fill="#de2a64"/><circle cx="95" cy="60" r="8" fill="#ffd9a0"/><circle cx="114" cy="63" r="8" fill="#8d5a3a"/><path d="M80 82q2-13 14-11 9 1 10 8 3-7 11-6 10 1 10 14z" fill="#ffd23f"/>`,
} as const;

/** Tap one and the form is already half filled in. */
export const IDEAS: { title: Key; art: string; start: string; end: string }[] = [
  { title: 'Taco night', art: 'dinner', start: '18:00', end: '21:00' },
  { title: 'Game night', art: 'games', start: '19:00', end: '22:00' },
  { title: 'Movie night', art: 'movie', start: '19:00', end: '22:00' },
  { title: 'Carne asada', art: 'cookout', start: '14:00', end: '19:00' },
  { title: 'Coffee and pan dulce', art: 'coffee', start: '09:00', end: '11:00' },
  { title: 'Around the fire pit', art: 'bonfire', start: '19:00', end: '22:00' },
];
