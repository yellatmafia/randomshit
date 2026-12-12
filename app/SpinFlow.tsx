"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Wheel, { useWheel } from "./Wheel";
import { getElement } from "@/lib/elements";

type P = { id: number; name: string; class: string; roles: string[] };
type Saved = { id: number; name: string; element: string };

const KEY = "nguhanh-result";

// DEBUG: a fake "testing" role with one person, "random". Each spin asks the server what the real
// balancing algorithm would pick (/api/spin-test) but nothing is saved, so you can spin forever.
// Set to false (or delete this block) before the real event.
const DEBUG_TEST = true;
const TEST_ROLE = "testing";
const TEST_PERSON: P = { id: -1, name: "random", class: "", roles: [TEST_ROLE] };
const LAND_AT = 11600; // ms after QUAY: the wheel stops as the 12 s clip ends (its fade-out starts at 11.6 s)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function readSaved(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v && typeof v.element === "string" ? v : null;
  } catch {
    return null;
  }
}

export default function SpinFlow() {
  const wheel = useWheel();
  const sfx = useRef<HTMLAudioElement | null>(null);

  function playSfx() {
    const a = sfx.current;
    if (!a) return;
    a.pause();
    a.currentTime = 0;
    a.volume = 0.85;
    a.play().catch(() => {});
  }

  function fadeOutSfx(ms = 900) {
    const a = sfx.current;
    if (!a || a.paused) return;
    const start = a.volume;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      a.volume = start * (1 - k);
      if (k < 1) requestAnimationFrame(step);
      else a.pause();
    };
    requestAnimationFrame(step);
  }
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [roles, setRoles] = useState<string[]>([]);
  const [people, setPeople] = useState<P[]>([]);
  const [role, setRole] = useState("");
  const [personId, setPersonId] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<Saved | null>(null);
  const [error, setError] = useState("");

  async function load() {
    setStatus("loading");
    setError("");
    try {
      const res = await fetch("/api/roster", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không tải được danh sách.");
      setRoles(DEBUG_TEST ? [...data.roles, TEST_ROLE] : data.roles);
      setPeople(DEBUG_TEST ? [...data.people, TEST_PERSON] : data.people);
      setStatus("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được danh sách.");
      setStatus("error");
    }
  }

  useEffect(() => {
    sfx.current = new Audio("/sfx/spin.mp3");
    sfx.current.preload = "auto";
    const saved = readSaved();
    if (saved) {
      wheel.park(saved.element);
      setResult(saved);
    } else {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const names = useMemo(
    () => people.filter((p) => p.roles.includes(role)).sort((a, b) => a.name.localeCompare(b.name, "vi")),
    [people, role]
  );
  const me = people.find((p) => String(p.id) === personId) ?? null;

  async function onSpin() {
    if (!me || spinning) return;
    setSpinning(true);
    setError("");
    playSfx();
    const t0 = performance.now();
    wheel.spinUp();
    try {
      if (me.id === TEST_PERSON.id) {
        const [res] = await Promise.all([
          fetch("/api/spin-test", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ role: TEST_ROLE }),
          }),
          sleep(900),
        ]);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Có lỗi xảy ra.");
        const element: string = data.element;
        await wheel.landOn(element, Math.max(1500, LAND_AT - (performance.now() - t0)));
        setResult({ id: me.id, name: me.name, element });
        return;
      }
      const [res] = await Promise.all([
        fetch("/api/spin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: me.id }),
        }),
        sleep(900),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Có lỗi xảy ra.");
      await wheel.landOn(data.element, Math.max(1500, LAND_AT - (performance.now() - t0)));
      const saved = { id: me.id, name: me.name, element: data.element };
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
      setResult(saved);
    } catch (e) {
      wheel.relax();
      fadeOutSfx(400);
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra.");
      load();
    } finally {
      setSpinning(false);
    }
  }

  const el = getElement(result?.element);

  return (
    <div className="stage-col">

      <div className="candy-stage">
        <div className="candy-slot">
          <Wheel wheelRef={wheel.wheelRef} pointerRef={wheel.pointerRef} />
        </div>
      </div>

      <section className="panel">
        {el && result ? (
          <div className="result" aria-live="polite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="r-img" src={el.img} alt={el.en} />
            <span className="r-el">Bạn thuộc hành <b>{el.name}</b></span>
            {result.id === TEST_PERSON.id && (
              <button className="btn-soft" onClick={() => { setResult(null); wheel.relax(); }}>
                Quay lại (test)
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="pick-row">
              <label className="field">
                <span>Ban</span>
                <select
                  value={role}
                  disabled={spinning || status !== "ready" || !roles.length}
                  onChange={(e) => { setRole(e.target.value); setPersonId(""); }}
                >
                  <option value="" disabled>
                    {status === "loading" ? "Đang tải…" : roles.length ? "Chọn ban" : "Chưa có danh sách"}
                  </option>
                  {roles.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>

              <label className="field">
                <span>Tên</span>
                <select value={personId} disabled={spinning || !role} onChange={(e) => setPersonId(e.target.value)}>
                  <option value="" disabled>
                    {!role ? "Chọn ban trước" : names.length ? "Chọn tên" : "Ban này đã quay hết"}
                  </option>
                  {names.map((p) => (
                    <option key={p.id} value={p.id}>{p.class ? `${p.name} · ${p.class}` : p.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <button className="spin-btn" onClick={onSpin} disabled={!me || spinning}>
              {spinning ? "Đang quay…" : "QUAY"}
            </button>

            {error && <p className="err" role="alert">{error}</p>}
            {status === "error" && <button className="btn-soft" onClick={load}>Thử lại</button>}
            {!error && status === "ready" && (
              <p className="note">Không thấy tên? Có thể bạn đã quay rồi. Hỏi admin nhé.</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
