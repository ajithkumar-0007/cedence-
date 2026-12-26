export type CompressedImage = { dataUrl: string; width: number; height: number };

const MAX_INPUT_BYTES = 20 * 1024 * 1024;

export async function compressImageFile(file: File, maxDim = 1024, quality = 0.82): Promise<CompressedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file (JPEG, PNG or WebP).");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That image is larger than 20 MB. Pick a smaller photo.");
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process that image.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    return { dataUrl, width, height };
  } catch (err) {
    if (err instanceof Error && err.message.length < 120 && err.message.includes("image")) throw err;
    throw new Error("That image could not be read. Try a JPEG or PNG photo.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That image could not be read."));
    img.src = src;
  });
}
