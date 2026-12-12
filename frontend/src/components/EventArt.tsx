import type { Category } from "../lib/types";

const PALETTES: Record<Category, [string, string, string]> = {
  concert: ["#2a1a8a", "#6c4dff", "#ff6b5e"],
  conference: ["#0e1226", "#2c3360", "#f4b740"],
  sports: ["#0b3b36", "#18806f", "#f4b740"],
  theatre: ["#4a0f2a", "#a3234f", "#f6f1e7"],
  festival: ["#ff6b5e", "#f4b740", "#6c4dff"],
  workshop: ["#14304f", "#2e6fb5", "#ff6b5e"],
};

const hash = (s: string): number => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Generated cover art (no network needed). Deterministic per event code, themed per category. */
export function EventArt({ category, seed, className = "" }: { category: Category; seed: string; className?: string }) {
  const [a, b, c] = PALETTES[category];
  const h = hash(seed);
  const gid = `g-${category}-${h}`;
  const shift = (h % 40) - 20;
  let motif;
  switch (category) {
    case "concert":
      motif = Array.from({ length: 26 }, (_, i) => { const ht = 20 + ((h >> (i % 12)) % 7) * 14 + Math.abs(13 - i) * -2 + 30; return <rect key={i} x={10 + i * 15} y={190 - ht} width="8" height={ht} rx="4" fill={c} opacity={0.35 + (i % 5) * 0.12} />; });
      break;
    case "conference":
      motif = Array.from({ length: 6 }, (_, r) => Array.from({ length: 10 }, (_, k) => <circle key={`${r}-${k}`} cx={40 + k * 38} cy={40 + r * 30} r={(h >> (r + k)) % 4 === 0 ? 5 : 2.5} fill={c} opacity="0.7" />));
      break;
    case "sports":
      motif = (<g fill="none" stroke={c} strokeWidth="3" opacity="0.7"><circle cx="200" cy="110" r="46" /><line x1="200" y1="20" x2="200" y2="200" /><rect x="30" y="30" width="340" height="160" rx="10" /></g>);
      break;
    case "theatre":
      motif = Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${i * 48 - 10} 0 Q${i * 48 + 24} 110 ${i * 48 - 10} 220 L${i * 48 + 22} 220 Q${i * 48 + 56} 110 ${i * 48 + 22} 0Z`} fill={c} opacity={i % 2 ? 0.14 : 0.07} />);
      break;
    case "festival":
      motif = Array.from({ length: 14 }, (_, i) => <line key={i} x1="200" y1="190" x2={200 + Math.cos((i / 14) * Math.PI - Math.PI) * 260} y2={190 + Math.sin((i / 14) * Math.PI - Math.PI) * 260} stroke={a === "#ff6b5e" ? "#fffbf2" : c} strokeWidth="6" opacity="0.4" />);
      break;
    default:
      motif = (<g stroke={c} strokeWidth="2.5" fill={c} opacity="0.8"><path d="M60 150 L140 70 L220 130 L300 50 L350 90" fill="none" />{[[60, 150], [140, 70], [220, 130], [300, 50], [350, 90]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" />)}</g>);
  }
  return (
    <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${category} event artwork`} className={className}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1" gradientTransform={`rotate(${shift} .5 .5)`}><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect width="400" height="220" fill={`url(#${gid})`} />
      {motif}
    </svg>
  );
}
