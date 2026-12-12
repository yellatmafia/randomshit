"use client";

import { useEffect, useMemo, useState } from "react";
import Wheel, { landingRotation, restingRotation } from "./Wheel";
import { getElement } from "@/lib/elements";

type P = { id: number; name: string; class: string; roles: string[] };
type Saved = { id: number; name: string; element: string };
type Step = "loading" | "error" | "role" | "name" | "ready" | "result";

const KEY = "nguhanh-result";

function readSaved(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v && typeof v.element === "string" ? v : null;
  } catch {
    return null;
  }
}

export default function SpinFlow() {
  const [step, setStep] = useState<Step>("loading");
  const [roles, setRoles] = useState<string[]>([]);
  const [people, setPeople] = useState<P[]>([]);
  const [role, setRole] = useState("");
  const [query, setQuery] = useState("");
  const [me, setMe] = useState<P | null>(null);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<Saved | null>(null);
  const [error, setError] = useState("");

  async function load() {
    setStep("loading");
    try {
      const res = await fetch("/api/roster", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load the list.");
      setRoles(data.roles);
      setPeople(data.people);
      setStep("role");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the list.");
      setStep("error");
    }
  }

  useEffect(() => {
    const saved = readSaved();
    if (saved) {
      setRotation(restingRotation(saved.element));
      setResult(saved);
      setStep("result");
    } else {
      load();
    }
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .filter((p) => p.roles.includes(role))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.class.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [people, role, query]);

  async function onSpin() {
    if (!me || spinning) return;
    setSpinning(true);
    setError("");
    try {
      const res = await fetch("/api/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: me.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setRotation((r) => landingRotation(r, data.element));
      const saved = { id: me.id, name: me.name, element: data.element };
      window.setTimeout(() => {
        try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
        setResult(saved);
        setSpinning(false);
        setStep("result");
      }, reduce ? 50 : 5300);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setSpinning(false);
    }
  }

  function nextPerson() {
    try { localStorage.removeItem(KEY); } catch {}
    setResult(null);
    setMe(null);
    setRole("");
    setQuery("");
    load();
  }

  const el = getElement(result?.element);

  return (
    <div className="spin-card">
      <h1>Vòng quay Ngũ Hành</h1>

      {step === "loading" && <p className="hello">Đang tải…</p>}

      {step === "error" && (
        <>
          <p className="err">{error}</p>
          <button className="btn" onClick={load}>Thử lại</button>
        </>
      )}

      {step === "role" && (
        <div className="stage">
          <p className="hello">Bước 1 · Bạn thuộc ban nào?</p>
          {roles.length ? (
            <div className="choices">
              {roles.map((r) => (
                <button key={r} className="choice" onClick={() => { setRole(r); setQuery(""); setStep("name"); }}>
                  {r}
                </button>
              ))}
            </div>
          ) : (
            <p className="hello">Danh sách chưa có ai. (The admin hasn't added anyone yet.)</p>
          )}
        </div>
      )}

      {step === "name" && (
        <div className="stage">
          <p className="hello">Bước 2 · Chọn tên của bạn trong ban <b>{role}</b></p>
          <input
            type="search"
            placeholder="Tìm tên hoặc lớp…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <div className="names">
            {list.map((p) => (
              <button key={p.id} className="name-row" onClick={() => { setMe(p); setStep("ready"); }}>
                <span>{p.name}</span>
                {p.class && <span className="tag">{p.class}</span>}
              </button>
            ))}
            {!list.length && (
              <p className="hello">Không thấy tên? Có thể bạn đã quay rồi. Hỏi admin nhé.</p>
            )}
          </div>
          <button className="btn-ghost" onClick={() => setStep("role")}>← Chọn ban khác</button>
        </div>
      )}

      {(step === "ready" || step === "result") && <Wheel rotation={rotation} />}

      {step === "ready" && me && (
        <div className="stage">
          <p className="hello">
            Xin chào, <b>{me.name}</b>{me.class && ` · ${me.class}`}
          </p>
          <button className="spin-btn" onClick={onSpin} disabled={spinning}>
            {spinning ? "Đang quay…" : "Quay!"}
          </button>
          {!spinning && (
            <button className="btn-ghost" onClick={() => setStep("name")}>Không phải tôi</button>
          )}
          {error && <p className="err" role="alert">{error}</p>}
        </div>
      )}

      {step === "result" && el && result && (
        <div className="result" aria-live="polite">
          <span className="han" style={{ color: el.id === "kim" ? "#eceef2" : el.color }}>{el.han}</span>
          <span className="label">{result.name} thuộc hành {el.name}</span>
          <span className="sub">{el.en} · Mỗi người chỉ quay một lần.</span>
          <button className="btn-ghost" onClick={nextPerson}>Người tiếp theo</button>
        </div>
      )}
    </div>
  );
}
