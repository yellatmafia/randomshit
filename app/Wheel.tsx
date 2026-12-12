"use client";

import { useCallback, useEffect, useRef } from "react";
import { ELEMENTS } from "@/lib/elements";

const C = 160;
const R = 156;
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
  }, []);

  const relax = useCallback(() => {
    s.current.mode = "idle";
  }, []);

  /**
   * Slows down from the current speed and stops with `elementId` under the pointer.
   * With `durationMs`, the stop happens exactly that many ms from now (used to sync with the sound).
   */
  const landOn = useCallback((elementId: string, durationMs?: number) => {
    const st = s.current;
    return new Promise<void>((done) => {
      const jitter = (Math.random() - 0.5) * (SEG - 18);
      const target = -indexOf(elementId) * SEG + jitter;
      const a0 = st.angle;
      const v0 = Math.max(st.speed, 200);
      const align = (dist: number) => {
        const base = a0 + dist;
        return base + ((((target - base) % 360) + 360) % 360) - a0;
      };
      let d: number;
      let ms: number;
      if (durationMs && durationMs > 600) {
        // The synced spin always runs, even with Reduce Motion on: it is the point of the page.
        // Ease-out cubic starts at 3·d/T deg/s. Pick the distance that matches the current speed for this
        // exact duration, nudged forward to land on the target, so the slow-down is smooth and ends on time.
        ms = durationMs;
        d = align(Math.max(0, (v0 * (ms / 1000)) / 3 - 180));
      } else if (st.reduce) {
        d = align(0);
        ms = 1;
      } else {
        d = align(MIN_TURNS * 360);
        ms = Math.min(7000, Math.max(3500, ((3 * d) / v0) * 1000));
      }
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
}: {
  wheelRef: React.RefObject<SVGGElement | null>;
  pointerRef: React.RefObject<HTMLDivElement | null>;
}) {
  // Each picture sits in the top wedge, then is rotated into place,
  // so it is upright when its wedge stops under the pointer.
  // Picture size and distance of its centre from the hub, per element.
  // Smaller size = more of the picture visible. Water and metal are zoomed out.
  const FIT: Record<string, { S: number; D: number }> = {
    thuy: { S: R * 0.92, D: R * 0.57 },
    kim: { S: R * 0.92, D: R * 0.57 },
    moc: { S: R * 0.8, D: R * 0.58 },
    hoa: { S: R * 0.8, D: R * 0.58 },
  };
  const fit = (id: string) => FIT[id] ?? { S: R * 1.24, D: R * 0.62 };
  return (
    <div className="wheel-wrap">
      <div className="pointer" ref={pointerRef} aria-hidden>
        <svg viewBox="0 0 40 46">
          <path d="M6 4 H34 L20 42 Z" fill="#fff3d6" stroke="#3b1a0b" strokeWidth="4" strokeLinejoin="round" />
        </svg>
      </div>
      <svg viewBox="0 0 320 320" role="img" aria-label="Vòng quay Ngũ Hành">
        <defs>
          <clipPath id="wedge">
            <path d={slicePath(0)} />
          </clipPath>
          <radialGradient id="shade" cx="50%" cy="50%" r="50%">
            <stop offset="60%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#3b1a0b" stopOpacity="0.35" />
          </radialGradient>
          <linearGradient id="gloss" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.45" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g ref={wheelRef} className="wheel">
          {ELEMENTS.map((e, i) => {
            const { S, D } = fit(e.id);
            return (
              <g key={e.id} transform={`rotate(${i * SEG} ${C} ${C})`}>
                <g clipPath="url(#wedge)">
                  <path d={slicePath(0)} fill={e.soft} />
                  <image href={e.img} x={C - S / 2} y={C - D - S / 2} width={S} height={S}
                    preserveAspectRatio="xMidYMid slice" />
                </g>
              </g>
            );
          })}
          <circle cx={C} cy={C} r={R} fill="url(#shade)" />
          {ELEMENTS.map((e, i) => {
            const [x, y] = point(i * SEG + SEG / 2, R);
            return <line key={e.id} x1={C} y1={C} x2={x} y2={y} stroke="#3b1a0b" strokeWidth="4" strokeLinecap="round" />;
          })}
        </g>
        <path d={`M ${C - R * 0.78} ${C - R * 0.2} A ${R * 0.82} ${R * 0.82} 0 0 1 ${C + R * 0.2} ${C - R * 0.78}`}
          fill="none" stroke="url(#gloss)" strokeWidth="14" strokeLinecap="round" pointerEvents="none" />
        <circle cx={C} cy={C} r={R} fill="none" stroke="#3b1a0b" strokeWidth="7" />
        <circle cx={C} cy={C} r={15} fill="#fff3d6" stroke="#3b1a0b" strokeWidth="5" />
      </svg>
    </div>
  );
}
