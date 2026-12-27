import { getDb } from "@/lib/db";
import { readMealPhoto } from "@/lib/images";
import { fail, requireUser } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { name } = await ctx.params;
  const match = /^([a-f0-9-]+)\.(jpg|png|webp)$/.exec(name);
  if (!match) return fail("Not found.", 404);
  const photoPath = `/api/uploads/${name}`;
  const db = await getDb();
  const owner = await db.get<{ id: number }>("SELECT id FROM meals WHERE photo_path = ? AND user_id = ?", photoPath, auth.user.id);
  if (!owner) return fail("Not found.", 404);
  const photo = await readMealPhoto(match[1] + "." + match[2]);
  if (!photo) return fail("Not found.", 404);
  return new Response(photo.bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "content-type": photo.contentType,
      "content-length": String(photo.bytes.length),
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
