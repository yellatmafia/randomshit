import { sql, ensureSchema } from "@/lib/db";

export const dynamic = "force-dynamic";

// Public: role list plus the people who have NOT spun yet. Results are never exposed here.
export async function GET() {
  try {
    await ensureSchema();
    const db = sql();
    const roleRows = (await db`
      SELECT role FROM (
        SELECT unnest(roles) AS role, min(id) AS first_id FROM people GROUP BY 1
      ) r ORDER BY first_id
    `) as { role: string }[];
    const people = (await db`
      SELECT id, name, class, roles FROM people WHERE element IS NULL ORDER BY name
    `) as { id: number; name: string; class: string; roles: string[] }[];
    return Response.json(
      { roles: roleRows.map((r) => r.role), people },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Could not load the list." }, { status: 500 });
  }
}
