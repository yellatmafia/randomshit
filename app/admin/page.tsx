import { headers } from "next/headers";
import { isAdmin } from "@/lib/auth";
import { sql, ensureSchema, type Member } from "@/lib/db";
import { ELEMENTS } from "@/lib/elements";
import { login, logout, addMembers, resetSpin, deleteMember } from "./actions";
import CopyButton from "./CopyButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Ngũ Hành", robots: { index: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!(await isAdmin())) {
    const { error } = await searchParams;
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
  const members = (await sql()`
    SELECT id, name, role, token, element, spun_at FROM members ORDER BY role, name
  `) as Member[];

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const base = `${proto}://${host}`;
  const linkFor = (m: Member) => `${base}/s/${m.token}`;

  const roles = [...new Set(members.map((m) => m.role))];
  const spun = members.filter((m) => m.element);
  const allLinks = members.map((m) => `${m.name} (${m.role}): ${linkFor(m)}`).join("\n");
  const pendingLinks = members
    .filter((m) => !m.element)
    .map((m) => `${m.name} (${m.role}): ${linkFor(m)}`)
    .join("\n");

  return (
    <main className="admin">
      <header>
        <div>
          <h1>Ngũ Hành · Dashboard</h1>
          <p className="stat">
            <b>{spun.length}</b> / {members.length} members have spun
          </p>
        </div>
        <form action={logout}>
          <button className="btn-ghost" type="submit">Log out</button>
        </form>
      </header>

      <section>
        <h2>Groups</h2>
        <div className="groups">
          {ELEMENTS.map((e) => {
            const list = spun.filter((m) => m.element === e.id);
            return (
              <div className="group" key={e.id}>
                <div className="group-head" style={{ background: e.color, color: e.ink }}>
                  <span className="han">{e.han}</span>
                  <span className="nm">{e.name}</span>
                  <span className="ct">{list.length}</span>
                </div>
                <ul>
                  {list.length ? (
                    list.map((m) => (
                      <li key={m.id}>
                        <span>{m.name}</span>
                        <span className="tag">{m.role}</span>
                      </li>
                    ))
                  ) : (
                    <li className="empty">No one yet</li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2>Balance by role</h2>
        <p className="hint">Within each role, the five elements never differ by more than 1.</p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Role</th>
                {ELEMENTS.map((e) => (
                  <th key={e.id} className="num">{e.name}</th>
                ))}
                <th className="num">Not spun</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r}>
                  <td>{r}</td>
                  {ELEMENTS.map((e) => (
                    <td key={e.id} className="num">
                      {members.filter((m) => m.role === r && m.element === e.id).length}
                    </td>
                  ))}
                  <td className="num">{members.filter((m) => m.role === r && !m.element).length}</td>
                </tr>
              ))}
              {!roles.length && (
                <tr><td colSpan={7} className="empty">Add members below to get started.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Add members</h2>
        <form action={addMembers} className="add-form">
          <p className="hint">One per line: <b>Name, Role</b>. You can also paste two columns from Google Sheets or Excel.</p>
          <textarea name="roster" rows={6} placeholder={"Nguyễn Văn A, Trưởng ban\nTrần Thị B, Thành viên"} />
          <div>
            <button className="btn" type="submit">Add & create links</button>
          </div>
        </form>
      </section>

      <section>
        <header>
          <h2>Members & personal links</h2>
          <div className="row-actions">
            {pendingLinks && <CopyButton text={pendingLinks} label="Copy links of those not spun" />}
            {allLinks && <CopyButton text={allLinks} label="Copy all links" />}
          </div>
        </header>
        <p className="hint">Each link works for one spin. Send each person only their own link.</p>
        <table className="members">
          <thead>
            <tr><th>Name</th><th>Role</th><th>Result</th><th></th></tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const e = ELEMENTS.find((x) => x.id === m.element);
              return (
                <tr key={m.id}>
                  <td><b>{m.name}</b></td>
                  <td><span className="tag">{m.role}</span></td>
                  <td>
                    {e ? (
                      <span className="pill"><span className="dot" style={{ background: e.color }} />{e.name}</span>
                    ) : (
                      <span className="empty">Not spun</span>
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      <CopyButton text={linkFor(m)} />
                      {m.element && (
                        <form action={resetSpin}>
                          <input type="hidden" name="id" value={m.id} />
                          <button className="btn-ghost btn-small" type="submit">Allow re-spin</button>
                        </form>
                      )}
                      <form action={deleteMember}>
                        <input type="hidden" name="id" value={m.id} />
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
    </main>
  );
}
