import { previewPick } from "@/lib/assign";

export const dynamic = "force-dynamic";

// DEBUG: runs the real balancing algorithm but writes nothing. Remove with the "testing" role.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const role = typeof body?.role === "string" && body.role.length <= 40 ? body.role : "testing";
  try {
    return Response.json({ element: await previewPick([role]) });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
