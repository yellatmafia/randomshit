import { headers } from "next/headers";
import { isAdmin } from "@/lib/auth";
import { sql, ensureSchema, type Person } from "@/lib/db";
import { ELEMENTS } from "@/lib/elements";
import { login, logout, resetSpin, deletePerson, resetAllSpins, deleteEveryone } from "./actions";
import CopyButton from "./CopyButton";
import RosterImport from "./RosterImport";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Ngũ Hành", robots: { index: false } };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; bad?: string }>;
}) {
  const { error, bad } = await searchParams;

  if (!(await isAdmin())) {
    return (
      <main className="login">
        <form action={login}>
          <h1>Admin</h1>
          <input type="password" name="password" placeholder="Password" autoComplete="current-password" required />
          {error && <p className="err">Wrong password.</p>}
          <button className="btn" type="submit">Log in</button>
        </form>
      </main>
    );
  }

  await ensureSchema();
  const people = (await sql()`
    SELECT id, name, class, roles, element, spun_at FROM people ORDER BY name
  `) as Person[];

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const shareLink = `${proto}://${host}/`;

  const roles: string[] = [];
  for (const p of [...people].sort((a, b) => a.id - b.id)) for (const r of p.roles) if (!roles.includes(r)) roles.push(r);
  const spun = people.filter((p) => p.element).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const pending = people.filter((p) => !p.element);

  return (
    <main className="admin">
      <header>
        <div>
          <h1>Ngũ Hành · Dashboard</h1>
          <p className="stat">
            <b>{spun.length}</b> / {people.length} people have spun
          </p>
        </div>
        <div className="row-actions">
          <CopyButton text={shareLink} label="Copy the shared link" />
          <form action={logout}>
            <button className="btn-ghost btn-small" type="submit">Log out</button>
          </form>
        </div>
      </header>

      <section>
        <h2>Groups</h2>
        <div className="scrolls">
          {ELEMENTS.map((e) => {
            const list = spun.filter((p) => p.element === e.id);
            return (
              <article className="scroll-card" data-el={e.id} key={e.id} style={{ "--c": e.color } as React.CSSProperties}>
                <div className="roller roller-top">
                  <span className="cap" />
                  <span className="plaque">
                    <span className="plaque-han">{e.han}</span>
                  </span>
                  <span className="cap" />
                </div>
                <div className="paper">
                  <p className="paper-title">
                    Hành {e.name} <span className="paper-count">{list.length}</span>
                  </p>
                  <table className="scroll-table">
                    <thead>
                      <tr><th>Tên</th><th>Lớp</th></tr>
                    </thead>
                    <tbody>
                      {list.length ? (
                        list.map((p) => (
                          <tr key={p.id}><td>{p.name}</td><td>{p.class}</td></tr>
                        ))
                      ) : (
                        <tr><td colSpan={2} className="scroll-empty">Chưa có ai</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="roller roller-bottom">
                  <span className="cap" />
                  <span className="cap" />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section>
        <h2>Balance by role</h2>
        <p className="hint">People in two roles count in both rows.</p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Role</th>
                {ELEMENTS.map((e) => <th key={e.id} className="num">{e.name}</th>)}
                <th className="num">Not spun</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r}>
                  <td>{r}</td>
                  {ELEMENTS.map((e) => (
                    <td key={e.id} className="num">
                      {people.filter((p) => p.roles.includes(r) && p.element === e.id).length}
                    </td>
                  ))}
                  <td className="num">{people.filter((p) => p.roles.includes(r) && !p.element).length}</td>
                </tr>
              ))}
              {!roles.length && <tr><td colSpan={7} className="empty">Import the roster below to get started.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Import roster</h2>
        <RosterImport />
      </section>

      <section>
        <h2>People</h2>
        <p className="hint">{pending.length} still to spin. "Allow re-spin" puts someone back in the list.</p>
        <table className="members">
          <thead>
            <tr><th>Name</th><th>Class</th><th>Roles</th><th>Result</th><th></th></tr>
          </thead>
          <tbody>
            {people.map((p) => {
              const e = ELEMENTS.find((x) => x.id === p.element);
              return (
                <tr key={p.id}>
                  <td><b>{p.name}</b></td>
                  <td>{p.class}</td>
                  <td><span className="tags">{p.roles.map((r) => <span key={r} className="tag">{r}</span>)}</span></td>
                  <td>
                    {e ? (
                      <span className="pill"><span className="dot" style={{ background: e.color }} />{e.name}</span>
                    ) : (
                      <span className="empty">Not spun</span>
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      {p.element && (
                        <form action={resetSpin}>
                          <input type="hidden" name="id" value={p.id} />
                          <button className="btn-ghost btn-small" type="submit">Allow re-spin</button>
                        </form>
                      )}
                      <form action={deletePerson}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn-danger btn-small" type="submit">Delete</button>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Danger zone</h2>
        {bad && <p className="err">Type the word exactly to confirm.</p>}
        <div className="danger">
          <form action={resetAllSpins} className="row-actions">
            <input name="confirm" placeholder='Type "RESET"' autoComplete="off" />
            <button className="btn-danger" type="submit">Clear all results</button>
          </form>
          <form action={deleteEveryone} className="row-actions">
            <input name="confirm" placeholder='Type "DELETE"' autoComplete="off" />
            <button className="btn-danger" type="submit">Delete everyone</button>
          </form>
        </div>
      </section>
    </main>
  );
}
