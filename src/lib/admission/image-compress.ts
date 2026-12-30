"use client";

/**
 * Compresses JPG/PNG images on the client so mobile uploads stay well under 2MB
 * without installing a heavy third-party dependency.
 */
export async function compressPhotoForUpload(
  file: File,
  maxBytes: number = 2 * 1024 * 1024,
  maxDimension: number = 1280
): Promise<File> {
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    return file;
  }

  // Already small enough and reasonable dimensions check happens quickly
  if (file.size <= 350 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      // Try JPEG compression progressively until under target size
      const tryEncode = (quality: number) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            if (blob.size <= maxBytes || quality <= 0.45) {
              const baseName = file.name.replace(/\.[^/.]+$/, "");
              const outFile = new File([blob], `${baseName}.jpg`, {
                type: "image/jpeg",
                lastModified: Date.now(),
              });
              resolve(outFile.size < file.size ? outFile : file);
              return;
            }
            tryEncode(Math.max(0.45, quality - 0.15));
          },
          "image/jpeg",
          quality
        );
      };

      tryEncode(0.82);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
