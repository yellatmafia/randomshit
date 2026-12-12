import { sql, ensureSchema } from "./db";

/**
 * Balanced assignment, all inside one locked Postgres transaction.
 * For each element and each of the person's roles:
 *   excess = (people of that role already on this element) - (the role's least-used element count)
 * An element with excess 0 in every role keeps each role's elements within 1 of each other.
 * For a one-role person this simply means "a least-used element in my role".
 * For someone in two roles where no element is free in both, the excess is weighted by
 * 1 / (people of that role still to spin + 1). The role with more spinners left can rebalance later,
 * so that role takes the hit.
 * Ties go to the element least used overall, then random.
 * The advisory lock stops two simultaneous spins from reading the same counts.
 */
export async function spin(personId: number): Promise<{ element: string } | { error: string }> {
  await ensureSchema();
  const db = sql();

  const [, assigned] = await db.transaction([
    db`SELECT pg_advisory_xact_lock(55555)`,
    db`
      WITH me AS (
        SELECT id, roles FROM people WHERE id = ${personId} AND element IS NULL
      ),
      my_roles AS (
        SELECT unnest(roles) AS role FROM me
      ),
      els AS (
        SELECT el FROM (VALUES ('kim'),('moc'),('thuy'),('hoa'),('tho')) AS e(el)
      ),
      counts AS (
        SELECT e.el, r.role,
          (SELECT count(*) FROM people p WHERE p.element = e.el AND r.role = ANY(p.roles)) AS c
        FROM els e CROSS JOIN my_roles r
      ),
      remaining AS (
        SELECT r.role,
          (SELECT count(*) FROM people p
            WHERE p.element IS NULL AND p.id <> (SELECT id FROM me) AND r.role = ANY(p.roles)) AS left_n
        FROM my_roles r
      ),
      cost AS (
        SELECT c.el,
          (c.c - min(c.c) OVER (PARTITION BY c.role))::float / (rm.left_n + 1) AS w
        FROM counts c JOIN remaining rm ON rm.role = c.role
      ),
      agg AS (
        SELECT e.el,
          COALESCE(sum(cost.w), 0) AS total_cost,
          COALESCE(max(cost.w), 0) AS worst,
          (SELECT count(*) FROM people p WHERE p.element = e.el) AS overall
        FROM els e LEFT JOIN cost ON cost.el = e.el
        GROUP BY e.el
      ),
      pick AS (
        SELECT el FROM agg ORDER BY total_cost, worst, overall, random() LIMIT 1
      )
      UPDATE people
         SET element = (SELECT el FROM pick), spun_at = now()
       WHERE id = (SELECT id FROM me)
      RETURNING element
    `,
  ]);

  const rows = assigned as { element: string }[];
  if (rows.length) return { element: rows[0].element };

  const exists = (await db`SELECT 1 FROM people WHERE id = ${personId}`) as unknown[];
  return { error: exists.length ? "Tên này đã quay rồi. (This name has already spun.)" : "Không tìm thấy tên này." };
}

/**
 * DEBUG: what the algorithm WOULD pick for someone with these roles, right now.
 * Read-only: same scoring as spin(), but nothing is written.
 */
export async function previewPick(roles: string[]): Promise<string> {
  await ensureSchema();
  const db = sql();
  const rows = (await db`
    WITH my_roles AS (
      SELECT unnest(${roles}::text[]) AS role
    ),
    els AS (
      SELECT el FROM (VALUES ('kim'),('moc'),('thuy'),('hoa'),('tho')) AS e(el)
    ),
    counts AS (
      SELECT e.el, r.role,
        (SELECT count(*) FROM people p WHERE p.element = e.el AND r.role = ANY(p.roles)) AS c
      FROM els e CROSS JOIN my_roles r
    ),
    remaining AS (
      SELECT r.role,
        (SELECT count(*) FROM people p WHERE p.element IS NULL AND r.role = ANY(p.roles)) AS left_n
      FROM my_roles r
    ),
    cost AS (
      SELECT c.el,
        (c.c - min(c.c) OVER (PARTITION BY c.role))::float / (rm.left_n + 1) AS w
      FROM counts c JOIN remaining rm ON rm.role = c.role
    ),
    agg AS (
      SELECT e.el,
        COALESCE(sum(cost.w), 0) AS total_cost,
        COALESCE(max(cost.w), 0) AS worst,
        (SELECT count(*) FROM people p WHERE p.element = e.el) AS overall
      FROM els e LEFT JOIN cost ON cost.el = e.el
      GROUP BY e.el
    )
    SELECT el FROM agg ORDER BY total_cost, worst, overall, random() LIMIT 1
  `) as { el: string }[];
  return rows[0].el;
}
