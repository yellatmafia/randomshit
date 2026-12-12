import { spin } from "@/lib/assign";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id <= 0) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    const result = await spin(id);
    if ("error" in result) return Response.json(result, { status: 409 });
    return Response.json(result);
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Something went wrong. Try again in a moment." }, { status: 500 });
  }
}
