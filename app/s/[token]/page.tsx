import { sql, ensureSchema } from "@/lib/db";
import Wheel from "./Wheel";

export const dynamic = "force-dynamic";

export default async function SpinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let member: { name: string; element: string | null } | null = null;

  if (/^[A-Za-z0-9_-]{8,64}$/.test(token)) {
    await ensureSchema();
    const rows = (await sql()`SELECT name, element FROM members WHERE token = ${token}`) as {
      name: string;
      element: string | null;
    }[];
    member = rows[0] ?? null;
  }

  return (
    <main className="spin-page">
      {member ? (
        <Wheel token={token} name={member.name} initial={member.element} />
      ) : (
        <div className="spin-card">
          <h1>Link không hợp lệ</h1>
          <p className="hello">This link doesn't work. Ask the admin for your personal link.</p>
        </div>
      )}
    </main>
  );
}
