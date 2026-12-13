import type { ReactNode } from 'react';
import { productArtKind, type ArtKind } from '@/lib/monitor';

// Flat line-art illustrations for products without a store photo; colors come from the theme tokens.
function Controller({ transform }: { transform: string }) {
  const body = 'M44 60q4-14 20-14h32q16 0 20 14l8 30q3 14-8 14-8 0-13-12l-3-8H60l-3 8q-5 12-13 12-11 0-8-14z';
  return <g transform={transform}>
    <path className="art-shadow" d={body} transform="translate(-5 6)"/>
    <path className="art-light" d={body}/>
    <path className="art-dark" d="M60 66h40l5 18H55z"/>
    <rect className="art-light" x="66" y="49" width="28" height="15" rx="3"/>
    <path className="art-stroke-accent" d="M66 61q14 5 28 0"/>
    <circle className="art-deep" cx="69" cy="82" r="6.5"/><circle className="art-dark" cx="69" cy="82" r="3"/>
    <circle className="art-deep" cx="91" cy="82" r="6.5"/><circle className="art-dark" cx="91" cy="82" r="3"/>
    <path className="art-dark" d="M50 62h4v-4h4v4h4v4h-4v4h-4v-4h-4z"/>
    <circle className="art-accent" cx="108" cy="59" r="2.6"/><circle className="art-cyan" cx="114" cy="65" r="2.6"/><circle className="art-dark" cx="102" cy="65" r="2.6"/><circle className="art-dark" cx="108" cy="71" r="2.6"/>
  </g>;
}
const ART: Record<ArtKind, ReactNode> = {
  console: <>
    <g transform="rotate(9 160 65)">
      <rect className="art-shadow" x="124" y="20" width="62" height="100" rx="8"/>
      <rect className="art-light" x="164" y="14" width="22" height="102" rx="6"/>
      <rect className="art-dark" x="148" y="11" width="24" height="108" rx="4"/>
      <rect className="art-accent" x="148" y="14" width="3.5" height="62" stroke="none"/>
      <path className="art-light" d="M130 20q0-8 8-9l12-2v110l-12-2q-8-1-8-9z"/>
      <rect className="art-deep" x="175" y="82" width="3" height="26" stroke="none"/>
    </g>
    <Controller transform="translate(-4 4) rotate(-10 80 76)"/>
  </>,
  gamepad: <Controller transform="translate(4 -42) scale(1.45)"/>,
  headset: <>
    <path className="art-shadow" d="M70 84V62a44 44 0 0188 0v22h-10V62a34 34 0 00-68 0v22z" transform="translate(-5 6)"/>
    <path className="art-light" d="M76 78V62a44 44 0 0188 0v16h-10V62a34 34 0 00-68 0v16z"/>
    <rect className="art-light" x="66" y="70" width="24" height="42" rx="11"/><rect className="art-dark" x="86" y="75" width="9" height="32" rx="4.5"/>
    <rect className="art-light" x="150" y="70" width="24" height="42" rx="11"/><rect className="art-dark" x="145" y="75" width="9" height="32" rx="4.5"/>
    <circle className="art-accent" cx="76" cy="91" r="4.5"/><circle className="art-cyan" cx="164" cy="91" r="4.5"/>
    <path className="art-stroke" d="M72 108q2 14 26 12" strokeWidth="2.6"/><rect className="art-accent" x="97" y="115" width="12" height="8" rx="4"/>
  </>,
  monitor: <>
    <path className="art-shadow" d="M38 28q82 11 164 0v64q-82-11-164 0z" transform="translate(-5 6)"/>
    <path className="art-light" d="M38 24q82 11 164 0v64q-82-11-164 0z"/>
    <path className="art-dark" d="M45 32q75 9 150 0v49q-75-9-150 0z"/>
    <path className="art-stroke-accent" d="M58 68l22-9 18 6 24-17 20 8 30-14"/>
    <circle className="art-cyan" cx="172" cy="42" r="3"/>
    <path className="art-dark" d="M113 82h14v20h-14z"/>
    <path className="art-light" d="M88 108q32-10 64 0v5H88z"/>
  </>,
  ssd: <>
    <g transform="rotate(-8 110 62)">
      <rect className="art-shadow" x="56" y="34" width="92" height="66" rx="7"/>
      <rect className="art-light" x="62" y="26" width="92" height="66" rx="7"/>
      <rect className="art-dark" x="72" y="36" width="72" height="28" rx="3"/>
      <path className="art-stroke-accent" d="M80 46h30M80 55h18"/>
      <circle className="art-cyan" cx="134" cy="50" r="5"/>
      <path className="art-stroke" stroke="var(--background)" d="M72 76h72M72 83h44"/>
    </g>
    <g transform="rotate(7 160 96)">
      <rect className="art-dark" x="112" y="86" width="94" height="22" rx="2.5"/>
      <rect className="art-light" x="122" y="91" width="20" height="12" rx="1.5"/><rect className="art-light" x="148" y="91" width="20" height="12" rx="1.5"/><rect className="art-accent" x="174" y="91" width="12" height="12" rx="1.5"/>
      <path className="art-cyan" d="M112 90h-6v14h6z"/><circle className="art-deep" cx="200" cy="97" r="3"/>
    </g>
  </>,
  ram: <g transform="rotate(-6 120 65)">
    {[0, 1].map(i => <g key={i} transform={`translate(${i * 12} ${i * 40})`}>
      <rect className="art-shadow" x="38" y="30" width="150" height="32" rx="3"/>
      <rect className="art-dark" x="44" y="24" width="150" height="32" rx="3"/>
      <path className="art-light" d="M50 24h138v14l-10 7H60l-10-7z"/>
      <path className="art-stroke-accent" d="M98 33h42"/>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => n === 5 ? null : <rect key={n} className={i ? 'art-cyan' : 'art-accent'} x={52 + n * 11.4} y="50" width="8" height="6" stroke="none"/>)}
    </g>)}
  </g>,
  gpu: <>
    <rect className="art-shadow" x="40" y="42" width="156" height="60" rx="9"/>
    <rect className="art-light" x="36" y="26" width="9" height="78" rx="2"/>
    <rect className="art-light" x="46" y="34" width="156" height="60" rx="9"/>
    <rect className="art-dark" x="53" y="41" width="142" height="46" rx="6"/>
    {[90, 158].map(cx => <g key={cx}>
      <circle className="art-deep" cx={cx} cy="64" r="19"/>
      <path className="art-stroke" strokeWidth="2.4" d={`M${cx} 64l0-15M${cx} 64l13 7.5M${cx} 64l-13 7.5M${cx} 64l13-7.5M${cx} 64l-13-7.5M${cx} 64l0 15`}/>
      <circle className={cx === 90 ? 'art-accent' : 'art-cyan'} cx={cx} cy="64" r="5"/>
    </g>)}
    <rect className="art-accent" x="113" y="44" width="22" height="3.5" rx="1.5" stroke="none"/>
    <rect className="art-cyan" x="70" y="94" width="72" height="9" rx="1.5"/><rect className="art-dark" x="150" y="94" width="18" height="9" rx="1.5"/>
  </>,
  generic: <>
    <path className="art-shadow" d="M120 34l54 22v44l-54 22-54-22V56z" transform="translate(-5 6)"/>
    <path className="art-light" d="M120 26l54 22-54 22-54-22z"/>
    <path className="art-dark" d="M66 48l54 22v44L66 92z"/>
    <path className="art-light" d="M174 48l-54 22v44l54-22z"/>
    <path className="art-accent" d="M88 39l54 22v16l-12 5V66L76 44z"/>
    <path className="art-stroke-accent" d="M140 96l22-9" stroke="var(--cyan)"/>
  </>,
};
export function ProductArt({ name, category }: { name: string; category: string }) {
  return <svg className="product-art" viewBox="0 0 240 130" role="img" aria-label={`Ilustração de ${name}`}>
    <path className="art-squiggle" d="M10 98c12-20 24 8 36-8s16-2 20-10"/><path className="art-squiggle" d="M196 26c10 10 18-10 30 0M204 112c8-8 14 4 24-6"/>
    <circle className="art-shape" cx="52" cy="20" r="4"/><circle className="art-shape" cx="222" cy="70" r="3"/>
    <path className="art-shape" d="M22 46l8 3-6 6z"/><rect className="art-shape" x="206" y="42" width="7" height="7" transform="rotate(12 209 45)"/>
    {ART[productArtKind(name, category)]}
  </svg>;
}
