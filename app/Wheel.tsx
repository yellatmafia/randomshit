import { ELEMENTS } from "@/lib/elements";

const C = 150;
const R = 146;
export const SEG = 360 / ELEMENTS.length;

function point(deg: number, r: number) {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)];
}

function slicePath(i: number) {
  const [x0, y0] = point(i * SEG - SEG / 2, R);
  const [x1, y1] = point(i * SEG + SEG / 2, R);
  return `M${C},${C} L${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} Z`;
}

/** Rotation that shows `elementId` under the pointer without spinning. */
export function restingRotation(elementId: string) {
  const i = ELEMENTS.findIndex((e) => e.id === elementId);
  return i < 0 ? 0 : -i * SEG;
}

/** Rotation that puts `elementId` under the pointer, after spinning forward from `from`. */
export function landingRotation(from: number, elementId: string) {
  const i = ELEMENTS.findIndex((e) => e.id === elementId);
  const jitter = (Math.random() - 0.5) * (SEG - 16);
  const current = ((from % 360) + 360) % 360;
  const target = (((-i * SEG - current) % 360) + 360) % 360;
  return from + 360 * 6 + target + jitter;
}

export default function Wheel({ rotation }: { rotation: number }) {
  return (
    <div className="wheel-wrap">
      <div className="pointer" aria-hidden />
      <svg viewBox="0 0 300 300" role="img" aria-label="Vòng quay Ngũ Hành">
        <g className="wheel" style={{ transform: `rotate(${rotation}deg)` }}>
          {ELEMENTS.map((e, i) => (
            <g key={e.id}>
              <path d={slicePath(i)} fill={e.color} stroke="#121318" strokeWidth="2" />
              <g transform={`rotate(${i * SEG} ${C} ${C})`}>
                <text x={C} y={62} textAnchor="middle" fill={e.ink}
                  style={{ fontFamily: "'Noto Serif SC', serif", fontSize: 34, fontWeight: 700 }}>
                  {e.han}
                </text>
                <text x={C} y={88} textAnchor="middle" fill={e.ink} style={{ fontSize: 15, fontWeight: 800 }}>
                  {e.name}
                </text>
              </g>
            </g>
          ))}
          <circle cx={C} cy={C} r={R} fill="none" stroke="#e2b04a" strokeWidth="4" />
        </g>
        <circle cx={C} cy={C} r={26} fill="#121318" stroke="#e2b04a" strokeWidth="4" />
        <circle cx={C} cy={C} r={7} fill="#e2b04a" />
      </svg>
    </div>
  );
}
