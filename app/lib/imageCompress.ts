/**
 * Compresses an uploaded/captured image on a canvas to max 1280px JPEG (< ~1 MB)
 * so label OCR uploads stay fast on Indian mobile networks and within API limits.
 */
export async function compressImageForOcr(
  file: File,
  maxDimension = 1280,
  quality = 0.8
): Promise<{ mimeType: "image/jpeg"; base64Data: string; previewUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file"));
    };
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image format"));
    el.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    const scale = maxDimension / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser canvas unavailable");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const compressedUrl = canvas.toDataURL("image/jpeg", quality);
  const base64Data = compressedUrl.split(",")[1] || "";

  return {
    mimeType: "image/jpeg",
    base64Data,
    previewUrl: compressedUrl,
  };
}
