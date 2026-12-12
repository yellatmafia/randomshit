"use client";

import { useCallback, useEffect, useRef } from "react";
import { ELEMENTS } from "@/lib/elements";

const C = 160;
const R = 146;
const SEG = 360 / ELEMENTS.length;

const IDLE = 14; // deg/s, slow drift while waiting
const FAST = 1080; // deg/s, full speed while the server decides
const ACCEL = 1600; // deg/s², spin-up
const MIN_TURNS = 4; // full turns during the slow-down

type Mode = "idle" | "fast" | "landing" | "stopped";

function point(deg: number, r: number) {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)];
}

function slicePath(i: number) {
  const [x0, y0] = point(i * SEG - SEG / 2, R);
  const [x1, y1] = point(i * SEG + SEG / 2, R);
  return `M${C},${C} L${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} Z`;
}

function indexOf(id: string) {
  return Math.max(0, ELEMENTS.findIndex((e) => e.id === id));
}

/** Drives the wheel with requestAnimationFrame: idle drift → spin-up → eased landing. */
export function useWheel() {
  const wheelRef = useRef<SVGGElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const s = useRef({
    angle: Math.random() * 360,
    speed: IDLE,
    mode: "idle" as Mode,
    edge: 0,
    land: null as null | { a0: number; d: number; ms: number; t0: number; done: () => void },
    reduce: false,
  });

  useEffect(() => {
    const st = s.current;
    st.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (st.mode === "idle") {
        const goal = st.reduce ? 0 : IDLE;
        st.speed += (goal - st.speed) * Math.min(1, dt * 1.5);
        st.angle += st.speed * dt;
      } else if (st.mode === "fast") {
        st.speed = Math.min(FAST, st.speed + ACCEL * dt);
        st.angle += st.speed * dt;
      } else if (st.mode === "landing" && st.land) {
        const t = Math.min(1, (now - st.land.t0) / st.land.ms);
        st.angle = st.land.a0 + st.land.d * (1 - Math.pow(1 - t, 3));
        if (t >= 1) {
          st.mode = "stopped";
          st.speed = 0;
          const done = st.land.done;
          st.land = null;
          done();
        }
      }

      if (wheelRef.current) wheelRef.current.style.transform = `rotate(${st.angle}deg)`;

      // Flick the pointer each time a segment edge passes under it.
      const edge = Math.floor((st.angle - SEG / 2) / SEG);
      if (edge !== st.edge) {
        st.edge = edge;
        const p = pointerRef.current;
        if (p && st.mode !== "idle") {
          p.classList.remove("tick");
          void p.offsetWidth;
          p.classList.add("tick");
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const spinUp = useCallback(() => {
    const st = s.current;
    st.mode = "fast";
    if (st.reduce) st.speed = FAST;
  }, []);

  const relax = useCallback(() => {
    s.current.mode = "idle";
  }, []);

  /** Slows down from the current speed and stops with `elementId` under the pointer. */
  const landOn = useCallback((elementId: string) => {
    const st = s.current;
    return new Promise<void>((done) => {
      const jitter = (Math.random() - 0.5) * (SEG - 18);
      const target = -indexOf(elementId) * SEG + jitter;
      const a0 = st.angle;
      const base = a0 + (st.reduce ? 0 : MIN_TURNS * 360);
      const final = base + ((((target - base) % 360) + 360) % 360);
      const d = final - a0;
      const v0 = Math.max(st.speed, 200);
      // Ease-out cubic starts at 3·d/T deg/s; match it to the current speed so there is no jolt.
      const ms = st.reduce ? 1 : Math.min(7000, Math.max(3500, ((3 * d) / v0) * 1000));
      st.land = { a0, d, ms, t0: performance.now(), done };
      st.mode = "landing";
    });
  }, []);

  /** Shows `elementId` under the pointer, not moving (for a result saved on this device). */
  const park = useCallback((elementId: string) => {
    const st = s.current;
    st.angle = -indexOf(elementId) * SEG;
    st.mode = "stopped";
    st.speed = 0;
  }, []);

  return { wheelRef, pointerRef, spinUp, relax, landOn, park };
}

export default function Wheel({
  wheelRef,
  pointerRef,
  glow,
}: {
  wheelRef: React.RefObject<SVGGElement | null>;
  pointerRef: React.RefObject<HTMLDivElement | null>;
  glow?: string;
}) {
  return (
    <div className="wheel-wrap" style={glow ? ({ "--glow": glow } as React.CSSProperties) : undefined}>
      <div className="wheel-glow" aria-hidden />
      <div className="pointer" ref={pointerRef} aria-hidden>
        <svg viewBox="0 0 40 52">
          <path d="M20 50 L4 16 A17 17 0 1 1 36 16 Z" fill="#e2b04a" stroke="#7a5a17" strokeWidth="2" />
          <circle cx="20" cy="17" r="6" fill="#121318" />
        </svg>
      </div>
      <svg viewBox="0 0 320 320" role="img" aria-label="Vòng quay Ngũ Hành">
        <defs>
          <radialGradient id="shade" cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.28" />
          </radialGradient>
          <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <circle cx={C} cy={C} r={R + 10} fill="#0c0d10" />
        <g ref={wheelRef} className="wheel">
          {ELEMENTS.map((e, i) => (
            <path key={e.id} d={slicePath(i)} fill={e.color} />
          ))}
          <circle cx={C} cy={C} r={R} fill="url(#shade)" />
          {ELEMENTS.map((e, i) => {
            const [x, y] = point(i * SEG + SEG / 2, R);
            return <line key={e.id} x1={C} y1={C} x2={x} y2={y} stroke="#0c0d10" strokeWidth="2.5" />;
          })}
          {ELEMENTS.map((e, i) => (
            <g key={e.id} transform={`rotate(${i * SEG} ${C} ${C})`}>
              <text x={C} y={C - 92} textAnchor="middle" dominantBaseline="middle" fill={e.ink} className="w-han">
                {e.han}
              </text>
              <text x={C} y={C - 58} textAnchor="middle" fill={e.ink} className="w-name">
                {e.name}
              </text>
            </g>
          ))}
          <circle cx={C} cy={C} r={R} fill="none" stroke="#e2b04a" strokeWidth="7" />
          {Array.from({ length: ELEMENTS.length * 3 }, (_, k) => {
            const [x, y] = point(k * (SEG / 3) + SEG / 2, R);
            return <circle key={k} cx={x} cy={y} r={k % 3 === 0 ? 4.2 : 2.4} fill="#fff4d2" />;
          })}
        </g>
        <circle cx={C} cy={C} r={R} fill="url(#shine)" pointerEvents="none" />
        <circle cx={C} cy={C} r={36} fill="#121318" stroke="#e2b04a" strokeWidth="5" />
        <text x={C} y={C + 1} textAnchor="middle" dominantBaseline="middle" className="w-hub">五行</text>
      </svg>
    </div>
  );
}
