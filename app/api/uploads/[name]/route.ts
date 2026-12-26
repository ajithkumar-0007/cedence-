import fs from "node:fs";
import path from "node:path";
import { getDb, uploadsDir } from "@/lib/db";
import { fail, requireUser } from "@/lib/http";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { name } = await ctx.params;
  const match = /^([a-f0-9-]+)\.(jpg|png|webp)$/.exec(name);
  if (!match) return fail("Not found.", 404);
  const photoPath = `/api/uploads/${name}`;
  const owner = getDb().prepare("SELECT id FROM meals WHERE photo_path = ? AND user_id = ?").get(photoPath, auth.user.id);
  if (!owner) return fail("Not found.", 404);
  const file = path.join(uploadsDir(), match[1] + "." + match[2]);
  if (!fs.existsSync(file)) return fail("Not found.", 404);
  const buffer = fs.readFileSync(file);
  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "content-type": TYPES[match[2]],
      "content-length": String(buffer.length),
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
