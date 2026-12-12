"use client";

import { useState } from "react";
import { ELEMENTS, getElement } from "@/lib/elements";

const C = 150;
const R = 146;
const SEG = 360 / ELEMENTS.length;

function point(deg: number, r: number) {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)];
}

function slicePath(i: number) {
  const [x0, y0] = point(i * SEG - SEG / 2, R);
  const [x1, y1] = point(i * SEG + SEG / 2, R);
  return `M${C},${C} L${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} Z`;
}

function restingAngle(elementId: string | null) {
  const i = ELEMENTS.findIndex((e) => e.id === elementId);
  return i < 0 ? 0 : -i * SEG;
}

export default function Wheel({ token, name, initial }: { token: string; name: string; initial: string | null }) {
  const [rotation, setRotation] = useState(() => restingAngle(initial));
  const [result, setResult] = useState<string | null>(initial);
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState("");

  async function onSpin() {
    if (spinning || result) return;
    setSpinning(true);
    setError("");
    try {
      const res = await fetch("/api/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const i = ELEMENTS.findIndex((e) => e.id === data.element);
      const jitter = (Math.random() - 0.5) * (SEG - 16);
      const current = ((rotation % 360) + 360) % 360;
      const target = (((-i * SEG - current) % 360) + 360) % 360;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setRotation(rotation + 360 * 6 + target + jitter);
      window.setTimeout(() => {
        setResult(data.element);
        setSpinning(false);
      }, reduce ? 50 : 5300);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setSpinning(false);
    }
  }

  const el = getElement(result);

  return (
    <div className="spin-card">
      <p className="hello">Xin chào, {name}</p>
      <h1>Vòng quay Ngũ Hành</h1>

      <div className="wheel-wrap">
        <div className="pointer" aria-hidden />
        <svg viewBox="0 0 300 300" role="img" aria-label="Five elements wheel">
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

      {el ? (
        <div className="result" aria-live="polite">
          <span className="han" style={{ color: el.color === "#d9dce1" ? "#eceef2" : el.color }}>{el.han}</span>
          <span className="label">Bạn thuộc hành {el.name}</span>
          <span className="sub">{el.en} · Each person gets one spin, so this is your result.</span>
        </div>
      ) : (
        <button className="spin-btn" onClick={onSpin} disabled={spinning}>
          {spinning ? "Đang quay…" : "Quay!"}
        </button>
      )}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}
