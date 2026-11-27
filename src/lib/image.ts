export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB (matches the storage bucket limit)
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Downscales large photos in the browser before upload (max 1600px, WebP),
 * so phone pictures upload fast and stay under the bucket's 5MB limit.
 * Falls back to the original file if anything goes wrong.
 */
export async function compressImage(file: File, maxSize = 1600, quality = 0.85): Promise<File> {
  if (file.type === "image/gif") return file; // keep animations intact
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1024 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality)
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], name, { type: "image/webp" });
  } catch {
    return file;
  }
}

export function extensionFor(file: File) {
  const fromType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  return fromType[file.type] ?? "jpg";
}
