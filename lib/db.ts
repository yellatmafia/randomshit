import { neon } from "@neondatabase/serverless";

export function sql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Add a Neon database to the Vercel project.");
  return neon(url);
}

let schemaReady: Promise<unknown> | null = null;

// Creates the table on first use, so there is no manual SQL step.
export function ensureSchema() {
  if (!schemaReady) {
    const db = sql();
    schemaReady = db`
      CREATE TABLE IF NOT EXISTS members (
        id         SERIAL PRIMARY KEY,
        name       TEXT NOT NULL,
        role       TEXT NOT NULL,
        token      TEXT NOT NULL UNIQUE,
        element    TEXT CHECK (element IN ('kim','moc','thuy','hoa','tho')),
        spun_at    TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

export type Member = {
  id: number;
  name: string;
  role: string;
  token: string;
  element: string | null;
  spun_at: string | null;
};
