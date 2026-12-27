import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cfBindings } from "./cf";
import { uploadsDir } from "./db";

const IMAGE_TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  jpeg: { ext: "jpg", magic: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { ext: "png", magic: (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  webp: {
    ext: "webp",
    magic: (b) => b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
  },
};

export function decodeImageDataUrl(dataUrl: string): { buffer: Buffer; ext: string } | { error: string } {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return { error: "Photo must be a JPEG, PNG or WebP image." };
  const type = IMAGE_TYPES[match[1]];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 3_500_000) return { error: "Photo is too large. Use an image under 3.5 MB." };
  if (!type.magic(buffer)) return { error: "Photo file does not look like a valid image." };
  return { buffer, ext: type.ext };
}

export async function saveMealPhoto(dataUrl: string): Promise<{ path: string; file: string } | { error: string }> {
  const decoded = decodeImageDataUrl(dataUrl);
  if ("error" in decoded) return decoded;
  const file = `${crypto.randomUUID()}.${decoded.ext}`;
  const bindings = await cfBindings();
  if (bindings?.MEAL_PHOTOS) {
    await bindings.MEAL_PHOTOS.put(file, decoded.buffer.buffer.slice(decoded.buffer.byteOffset, decoded.buffer.byteOffset + decoded.buffer.byteLength) as ArrayBuffer, {
      contentType: decoded.ext === "jpg" ? "image/jpeg" : `image/${decoded.ext}`,
    });
  } else {
    fs.writeFileSync(path.join(uploadsDir(), file), decoded.buffer);
  }
  return { path: `/api/uploads/${file}`, file };
}

export async function readMealPhoto(file: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const bindings = await cfBindings();
  if (bindings?.MEAL_PHOTOS) {
    const obj = await bindings.MEAL_PHOTOS.get(file);
    if (!obj) return null;
    return {
      bytes: new Uint8Array(await obj.arrayBuffer()),
      contentType: file.endsWith(".png") ? "image/png" : file.endsWith(".webp") ? "image/webp" : "image/jpeg",
    };
  }
  const full = path.join(uploadsDir(), file);
  if (!fs.existsSync(full)) return null;
  const buffer = fs.readFileSync(full);
  return {
    bytes: new Uint8Array(buffer),
    contentType: file.endsWith(".png") ? "image/png" : file.endsWith(".webp") ? "image/webp" : "image/jpeg",
  };
}

export async function deleteMealPhoto(file: string): Promise<void> {
  const bindings = await cfBindings();
  if (bindings?.MEAL_PHOTOS) {
    await bindings.MEAL_PHOTOS.delete(file);
    return;
  }
  try {
    fs.unlinkSync(path.join(uploadsDir(), file));
  } catch {
    // ignore missing file
  }
}
