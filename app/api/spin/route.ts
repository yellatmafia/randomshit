import { spin } from "@/lib/assign";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body?.token === "string" ? body.token : "";
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(token)) {
    return Response.json({ error: "This link is not valid." }, { status: 400 });
  }
  try {
    const result = await spin(token);
    if (!result) return Response.json({ error: "This link is not valid." }, { status: 404 });
    return Response.json(result);
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Something went wrong. Try again in a moment." }, { status: 500 });
  }
}
