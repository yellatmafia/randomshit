"use client";

import { useState } from "react";
import { importRoster } from "./actions";

export default function RosterImport() {
  const [text, setText] = useState("");
  return (
    <form action={importRoster} className="add-form" onSubmit={() => setTimeout(() => setText(""), 0)}>
      <p className="hint">
        One line per person per role: <b>Name, Class, Role</b>. Paste from a sheet (three columns) or load a .csv/.txt file.
        If the same name and class appear under two roles, they become one person with both roles.
      </p>
      <input
        type="file"
        accept=".csv,.txt,text/csv,text/plain"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) setText(await f.text());
        }}
      />
      <textarea
        name="roster"
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"Nguyễn Văn A, 12A1, PR\nTrần Thị B, 11A8, CHUYÊN MÔN"}
      />
      <div>
        <button className="btn" type="submit" disabled={!text.trim()}>
          Import {text.trim() ? `(${text.trim().split(/\r?\n/).filter(Boolean).length} lines)` : ""}
        </button>
      </div>
    </form>
  );
}
