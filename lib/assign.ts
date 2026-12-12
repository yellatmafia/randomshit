import { sql, ensureSchema } from "./db";

/**
 * Balanced assignment, all inside one locked Postgres transaction:
 *  1. Count how many members of THIS person's role already hold each element.
 *  2. Keep only the elements with the lowest count for that role.
 *  3. Break ties by the lowest overall count, then pick at random.
 * Each role therefore stays spread across the five elements, never more than 1 apart,
 * and the elements stay balanced overall as well.
 * The advisory lock stops two simultaneous spins from reading the same counts.
 */
export async function spin(token: string): Promise<{ element: string; fresh: boolean } | null> {
  await ensureSchema();
  const db = sql();

  const [, assigned] = await db.transaction([
    db`SELECT pg_advisory_xact_lock(55555)`,
    db`
      WITH me AS (
        SELECT id, role FROM members WHERE token = ${token} AND element IS NULL
      ),
      counts AS (
        SELECT e.el,
          (SELECT count(*) FROM members m
             WHERE m.element = e.el AND m.role = (SELECT role FROM me)) AS role_cnt,
          (SELECT count(*) FROM members m WHERE m.element = e.el) AS total_cnt
        FROM (VALUES ('kim'),('moc'),('thuy'),('hoa'),('tho')) AS e(el)
      ),
      pick AS (
        SELECT el FROM counts ORDER BY role_cnt, total_cnt, random() LIMIT 1
      )
      UPDATE members
         SET element = (SELECT el FROM pick), spun_at = now()
       WHERE id = (SELECT id FROM me)
      RETURNING element
    `,
  ]);

  const rows = assigned as { element: string }[];
  if (rows.length) return { element: rows[0].element, fresh: true };

  // Already spun (one spin only) or unknown link.
  const existing = (await db`SELECT element FROM members WHERE token = ${token}`) as { element: string | null }[];
  if (!existing.length || !existing[0].element) return null;
  return { element: existing[0].element, fresh: false };
}
