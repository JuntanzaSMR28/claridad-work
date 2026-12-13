export async function extractTextFromImage(
  imageDataUrl: string,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('spa', 1, {
    logger: (info) => {
      if (info.status === 'recognizing text' && typeof info.progress === 'number') {
        onProgress?.(Math.round(info.progress * 100));
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(imageDataUrl);
    return text.trim();
  } finally {
    await worker.terminate();
  }
}
