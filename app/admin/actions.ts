"use server";

import crypto from "node:crypto";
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

// One member per line: "Name, Role" (a tab works too, so you can paste two columns from a sheet).
export async function addMembers(formData: FormData) {
  await requireAdmin();
  await ensureSchema();
  const lines = String(formData.get("roster") ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows = lines
    .map((line) => {
      const cut = Math.max(line.lastIndexOf(","), line.lastIndexOf("\t"));
      if (cut <= 0) return null;
      const name = line.slice(0, cut).trim().slice(0, 80);
      const role = line.slice(cut + 1).trim().slice(0, 40);
      return name && role ? { name, role } : null;
    })
    .filter((r): r is { name: string; role: string } => r !== null);

  if (rows.length) {
    const db = sql();
    await db.transaction(
      rows.map(
        (r) => db`INSERT INTO members (name, role, token)
                  VALUES (${r.name}, ${r.role}, ${crypto.randomBytes(9).toString("base64url")})`
      )
    );
  }
  revalidatePath("/admin");
}

export async function resetSpin(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (Number.isInteger(id)) await sql()`UPDATE members SET element = NULL, spun_at = NULL WHERE id = ${id}`;
  revalidatePath("/admin");
}

export async function deleteMember(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (Number.isInteger(id)) await sql()`DELETE FROM members WHERE id = ${id}`;
  revalidatePath("/admin");
}
