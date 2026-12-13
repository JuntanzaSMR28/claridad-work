export interface CompressedImage {
  base64: string;
  mimeType: string;
  previewUrl: string;
  sizeKB: number;
}

export async function compressScreenshot(
  file: File,
  maxWidth = 1280,
  quality = 0.78,
): Promise<CompressedImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No fue posible procesar la imagen en este navegador.');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.split(',')[1] ?? '';
  const sizeKB = Math.round((base64.length * 3) / 4 / 1024);

  return {
    base64,
    mimeType: 'image/jpeg',
    previewUrl: dataUrl,
    sizeKB,
  };
}
