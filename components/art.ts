import type { Key } from '@/lib/i18n';

/** The illustrated invitations. Every string here is ours; nothing a person types ever goes into the SVG. */
type Scene = { label: Key; sky: string; ground: string; deep: string; svg: string };

const flame = `
<ellipse cx="195" cy="222" rx="112" ry="17" fill="#000" opacity=".28"/>
<path d="M195 32c14 34 58 56 54 112-3 38-28 56-54 56s-52-18-54-54c-1-28 16-40 22-60 6 10 10 16 16 20 2-28 4-50 16-74z" fill="#ff8a1f"/>
<path d="M197 86c8 24 32 36 30 70-2 26-16 40-32 40s-31-14-32-36c0-18 10-26 14-38 5 7 8 10 12 12 0-18 2-32 8-48z" fill="#ffc93c"/>
<path d="M197 140c5 12 15 18 14 34-1 13-8 20-16 20s-15-7-15-18c0-14 14-20 17-36z" fill="#fff"/>
<path d="M112 192l160 26-4 18-160-26z" fill="#6b3a1c"/><path d="M278 192l-160 26 4 18 160-26z" fill="#8a4d26"/>
<circle cx="111" cy="201" r="9" fill="#d9a066"/><circle cx="279" cy="201" r="9" fill="#d9a066"/>`;

const candle = (x: number, c: string) => `
<rect x="${x - 5}" y="66" width="10" height="42" rx="2" fill="${c}"/>
<path d="M${x} 36c5 10 9 14 9 20a9 9 0 0 1-18 0c0-6 4-10 9-20z" fill="#ffc93c"/>
<path d="M${x} 48c2 5 4 6 4 10a4 4 0 0 1-8 0c0-4 2-5 4-10z" fill="#fff"/>`;
const cake = `
<ellipse cx="195" cy="226" rx="128" ry="15" fill="#000" opacity=".25"/>
<ellipse cx="195" cy="216" rx="116" ry="14" fill="#fff"/>
${candle(155, '#ff6b6b')}${candle(195, '#fff')}${candle(235, '#ff6b6b')}
<path d="M103 116q0-14 14-14h156q14 0 14 14v98H103z" fill="#ffd9a0"/>
<path d="M255 102h18q14 0 14 14v98h-32z" fill="#e9b26c"/>
<path d="M103 116q0-14 14-14h156q14 0 14 14v22c0 18-22 18-23 2-2 26-24 26-25 2-1 14-21 14-22-2-2 34-26 34-27 2-1 12-20 12-21-2-2 28-25 28-26 0-1 14-20 14-21 0-2 14-19 10-19-4z" fill="#ff5d8f"/>
<path d="M103 176h184" stroke="#ff5d8f" stroke-width="9"/>`;

const grill = `
<ellipse cx="195" cy="236" rx="104" ry="13" fill="#000" opacity=".27"/>
<path d="M158 160l-34 74M232 160l34 74M195 164v68" stroke="#2b2b33" stroke-width="9" stroke-linecap="round"/>
<path d="M150 58c-14-14 12-20 0-38M195 52c-14-14 12-20 0-38M240 58c-14-14 12-20 0-38" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".75"/>
<path d="M97 112h196c0 40-38 66-98 66s-98-26-98-66z" fill="#2b2b33"/>
<path d="M232 112h61c0 34-28 58-73 65 10-16 14-38 12-65z" fill="#15151a"/>
<rect x="86" y="102" width="218" height="13" rx="6.500" fill="#c9ccd6"/>
<path d="M112 94c0-12 13-16 28-16s30 3 30 15-14 11-29 11-29 2-29-10z" fill="#8c3b1f"/><path d="M122 90l10 9M138 86l12 13M153 86l8 9" stroke="#4a1b0b" stroke-width="3.500" stroke-linecap="round"/>
<path d="M182 90q34-14 68 0" stroke="#ffc93c" stroke-width="17" stroke-linecap="round" fill="none"/><path d="M190 88v6M203 85v7M216 84v7M229 85v7M242 88v6" stroke="#b97900" stroke-width="2.500"/>
<path d="M264 82h22v18h-22z" fill="#5fbf4a"/><path d="M275 80V66" stroke="#fff" stroke-width="4"/>`;

const pot = `
<ellipse cx="195" cy="230" rx="140" ry="14" fill="#000" opacity=".25"/>
<path d="M160 66c-14-16 12-22 0-42M195 62c-14-16 12-24 0-46M230 66c-14-16 12-22 0-42" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".75"/>
<path d="M93 120h-18a12 12 0 0 0 0 26h20M297 120h18a12 12 0 0 1 0 26h-20" stroke="#7d2413" stroke-width="10" fill="none"/>
<path d="M90 98h210l-8 92q-4 32-40 32H138q-36 0-40-32z" fill="#d2512b"/>
<path d="M262 98h38l-8 92q-4 32-40 32h-22q30-40 32-124z" fill="#a83a1a"/>
<ellipse cx="195" cy="98" rx="105" ry="20" fill="#7d2413"/><ellipse cx="195" cy="99" rx="92" ry="14" fill="#c4231c"/>
<g fill="#fff4d6"><circle cx="150" cy="98" r="6"/><circle cx="178" cy="104" r="6"/><circle cx="222" cy="97" r="6"/><circle cx="250" cy="102" r="5"/></g>
<path d="M194 94q10-12 20-4-8 10-20 4z" fill="#5fbf4a"/><circle cx="132" cy="101" r="4" fill="#5fbf4a"/><circle cx="238" cy="94" r="4" fill="#ff8a8a"/>
<path d="M97 150l22 16 22-16 22 16 22-16 22 16 22-16 22 16 22-16 22 14" stroke="#ffc93c" stroke-width="6" fill="none"/>`;

const burst = (x: number, y: number, r: number, c: string) =>
  Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const p = (k: number) => `${(x + Math.cos(a) * r * k).toFixed(1)} ${(y + Math.sin(a) * r * k).toFixed(1)}`;
    const end = p(1.02).split(' ');
    return `<path d="M${p(0.3)}L${p(i % 2 ? 0.86 : 0.7)}" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="${end[0]}" cy="${end[1]}" r="3.500" fill="#fff"/>`;
  }).join('');
const fireworks = `
${burst(118, 84, 66, '#ffc93c')}${burst(272, 72, 58, '#ff5d8f')}${burst(200, 150, 44, '#4fd6c8')}
<path d="M40 236v-34h26v-16l22-18 22 18v50zM128 236v-24h34v24zM176 236v-44l28-22 28 22v44zM248 236v-28h30v28zM292 236v-50l20-16 20 16v50z" fill="#140630"/>
<g fill="#ffc93c"><path d="M80 196h16v14H80zM196 200h16v15h-16zM305 194h14v14h-14zM140 220h9v8h-9zM258 216h9v9h-9z"/></g>`;

const popcorn = `
<ellipse cx="195" cy="234" rx="96" ry="13" fill="#000" opacity=".28"/>
<path d="M126 92h138l-16 140H142z" fill="#fff"/><path d="M126 92h27l7 140h-18zM181 92h28l-3 140h-22zM237 92h27l-16 140h-17z" fill="#e3342f"/><path d="M226 92h38l-16 140h-26z" fill="#000" opacity=".12"/>
<g fill="#ffe9a8"><circle cx="140" cy="84" r="17"/><circle cx="168" cy="70" r="20"/><circle cx="200" cy="58" r="22"/><circle cx="230" cy="72" r="19"/><circle cx="252" cy="86" r="15"/><circle cx="196" cy="86" r="22"/></g>
<g fill="#ffcf4d"><circle cx="146" cy="88" r="7"/><circle cx="176" cy="74" r="8"/><circle cx="208" cy="64" r="8"/><circle cx="236" cy="80" r="7"/><circle cx="194" cy="92" r="8"/></g><circle cx="118" cy="40" r="9" fill="#ffe9a8"/><circle cx="272" cy="34" r="10" fill="#ffe9a8"/>`;

const cards = `
<ellipse cx="195" cy="232" rx="130" ry="13" fill="#000" opacity=".26"/>
<g transform="rotate(-14 150 130)"><rect x="100" y="52" width="92" height="136" rx="10" fill="#fff"/><path d="M146 86c12-18 34 0 20 18l-20 24-20-24c-14-18 8-36 20-18z" fill="#e3342f"/></g>
<g transform="rotate(9 230 120)"><rect x="180" y="40" width="92" height="136" rx="10" fill="#ffd23f"/><circle cx="226" cy="108" r="28" fill="#ff8a1f"/><path d="M226 66v-10M226 160v-10M184 108h-6M274 108h-6M198 80l-6-6M260 142l-6-6M254 80l6-6M192 142l6-6" stroke="#ff8a1f" stroke-width="7" stroke-linecap="round"/></g>
<path d="M128 176l44-14 44 14v44l-44 14-44-14z" fill="#fff"/><path d="M172 190l44-14v44l-44 14z" fill="#cfd6ea"/><path d="M128 176l44-14 44 14-44 14z" fill="#eef1fa"/><g fill="#1b1b1f"><circle cx="150" cy="208" r="6"/><circle cx="184" cy="216" r="4.500"/><circle cx="204" cy="196" r="4.500"/><ellipse cx="172" cy="176" rx="7" ry="4"/></g>`;

const coffee = `
<ellipse cx="195" cy="226" rx="140" ry="15" fill="#000" opacity=".22"/><ellipse cx="195" cy="216" rx="130" ry="15" fill="#fff"/>
<path d="M142 78c-14-15 12-21 0-40M172 74c-14-15 12-21 0-40" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".8"/>
<path d="M96 122a26 26 0 0 0 0 56" stroke="#1f3fd1" stroke-width="13" fill="none"/><path d="M94 98h122v76q0 38-38 38h-46q-38 0-38-38z" fill="#2f56e0"/><path d="M188 98h28v76q0 38-38 38h-10q20-14 20-44z" fill="#1c3aa8"/><ellipse cx="155" cy="98" rx="61" ry="12" fill="#5a2c14"/>
<path d="M94 140l20 12 20-12 21 12 21-12 20 12 20-12" stroke="#ffd23f" stroke-width="6" fill="none"/>
<path d="M214 206q0-46 48-46t48 46z" fill="#ff8fb0"/><path d="M286 164q24 8 24 42h-24q8-22 0-42z" fill="#ea6d93"/><path d="M230 174l-4 30M248 163l-3 42M268 161l2 44M288 168l6 36" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;

export const ART: Record<string, Scene> = {
  bonfire: { label: 'Bonfire', sky: '#d8265f', ground: '#a81648', deep: '#4a1230', svg: flame },
  birthday: { label: 'Birthday', sky: '#0b7f86', ground: '#07616a', deep: '#06363c', svg: cake },
  cookout: { label: 'Cookout', sky: '#d1450d', ground: '#a03006', deep: '#431604', svg: grill },
  dinner: { label: 'Dinner', sky: '#2b54c9', ground: '#1c3a99', deep: '#101f57', svg: pot },
  fireworks: { label: 'Celebration', sky: '#5a2ca0', ground: '#3d1c73', deep: '#220e45', svg: fireworks },
  games: { label: 'Games', sky: '#0f7a4c', ground: '#0a5a38', deep: '#063221', svg: cards },
  movie: { label: 'Movie', sky: '#25306f', ground: '#18204f', deep: '#0d1233', svg: popcorn },
  coffee: { label: 'Coffee', sky: '#b8472a', ground: '#8f311b', deep: '#421409', svg: coffee },
};
export const sceneOf = (art: string) => ART[art] ?? ART.bonfire;

/** Papel picado, one 390-wide stretch of it. */
export const garland = `
<path d="M0 16Q195 84 390 16" stroke="#000" stroke-opacity=".45" stroke-width="2.500" fill="none"/>
<path d="M14 21l46 14-7 50-9-9-9 6-9-10-10 5z" fill="#ffc93c"/><path d="M72 38l48 8-4 48-10-8-9 7-9-9-10 5z" fill="#fff"/>
<path d="M134 48l48 2v49l-10-7-9 8-9-8-11 6z" fill="#2ec4b6"/><path d="M198 50l48-2 3 48-11-6-8 9-9-8-10 7z" fill="#ffc93c"/>
<path d="M260 47l48-9 7 48-11-5-8 9-10-7-9 8z" fill="#fff"/><path d="M322 35l46-14 10 47-11-4-7 10-10-7-9 9z" fill="#2ec4b6"/>`;

export function cardSvg(art: string) {
  const s = sceneOf(art);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${s.sky}"/><path d="M0 500Q300 440 640 486T1200 460V630H0z" fill="${s.ground}"/>
${[0, 1, 2].map((i) => `<g transform="translate(${i * 400} 0) scale(1.026)">${garland}</g>`).join('')}
<g transform="translate(252 130) scale(1.78)">${s.svg}</g></svg>`;
}
