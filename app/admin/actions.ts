"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql, ensureSchema } from "@/lib/db";
import { isAdmin, checkPassword, startAdminSession, endAdminSession } from "@/lib/auth";

// Every action re-checks the session: server actions are public endpoints.
async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin");
}

export async function login(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (!checkPassword(password)) redirect("/admin?error=1");
  await startAdminSession();
  redirect("/admin");
}

export async function logout() {
  await endAdminSession();
  redirect("/admin");
}

/**
 * One line per membership: "Name, Class, Role" (or "Name, Role"). Tabs work too.
 * The same name + class on several lines becomes ONE person with several roles.
 */
export async function importRoster(formData: FormData) {
  await requireAdmin();
  await ensureSchema();

  const people = new Map<string, { name: string; cls: string; roles: Set<string> }>();
  for (const raw of String(formData.get("roster") ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = (line.includes("\t") ? line.split("\t") : line.split(",")).map((s) => s.trim());
    if (parts.length < 2) continue;
    const name = parts[0].replace(/\s+/g, " ").slice(0, 80);
    const cls = parts.length >= 3 ? parts[1].toUpperCase().replace(/\s+/g, "").slice(0, 20) : "";
    const role = parts[parts.length - 1].replace(/\s+/g, " ").slice(0, 40);
    if (!name || !role || name.toLowerCase() === "name" || name.toUpperCase() === "HỌ VÀ TÊN") continue;
    const key = `${name.toLowerCase()}|${cls}`;
    const p = people.get(key) ?? { name, cls, roles: new Set<string>() };
    p.roles.add(role);
    people.set(key, p);
  }

  if (people.size) {
    const db = sql();
    await db.transaction(
      [...people.values()].map(
        (p) => db`
          INSERT INTO people (name, class, roles) VALUES (${p.name}, ${p.cls}, ${[...p.roles]})
          ON CONFLICT (name, class) DO UPDATE
            SET roles = ARRAY(SELECT DISTINCT r FROM unnest(people.roles || EXCLUDED.roles) AS r)
        `
      )
    );
  }
  revalidatePath("/admin");
}

export async function resetSpin(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (Number.isInteger(id)) await sql()`UPDATE people SET element = NULL, spun_at = NULL WHERE id = ${id}`;
  revalidatePath("/admin");
}

export async function deletePerson(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (Number.isInteger(id)) await sql()`DELETE FROM people WHERE id = ${id}`;
  revalidatePath("/admin");
}

export async function resetAllSpins(formData: FormData) {
  await requireAdmin();
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "RESET") redirect("/admin?bad=1");
  await sql()`UPDATE people SET element = NULL, spun_at = NULL`;
  revalidatePath("/admin");
}

export async function deleteEveryone(formData: FormData) {
  await requireAdmin();
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") redirect("/admin?bad=1");
  await sql()`DELETE FROM people`;
  revalidatePath("/admin");
}
