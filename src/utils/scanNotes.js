import { createWorker } from 'tesseract.js';
import { autoStructureNotes } from './autoStructure';

/**
 * Comprime una imagen File en el navegador usando <canvas> (máx. 1600px de ancho, JPEG 0.8).
 */
export async function compressImageToJpeg(file, maxWidth = 1600, quality = 0.8) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image load error'));
      image.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);

    return {
      mimeType: 'image/jpeg',
      dataUrl,
      name: file.name || 'photo.jpg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Extrae texto de una o varias imágenes en el navegador usando Tesseract.js (100 % local),
 * reportando progreso real 0-100% y estructurando el resultado con autoStructureNotes.
 */
export async function scanImagesOffline({
  images,
  lang = 'es',
  title = '',
  onProgress,
}) {
  if (!images || images.length === 0) {
    throw new Error('NO_IMAGES');
  }

  const tessLang = lang === 'en' ? 'eng' : 'spa';
  let currentPhotoIndex = 0;

  const worker = await createWorker(tessLang, 1, {
    logger: (m) => {
      if (typeof m.progress === 'number' && onProgress) {
        const overall = Math.min(
          99,
          Math.round(((currentPhotoIndex + m.progress) / images.length) * 100)
        );
        onProgress({
          percent: overall,
          photoIndex: currentPhotoIndex + 1,
          totalPhotos: images.length,
        });
      }
    },
  });

  try {
    const extractedParts = [];
    for (let i = 0; i < images.length; i += 1) {
      currentPhotoIndex = i;
      onProgress?.({
        percent: Math.round((i / images.length) * 100),
        photoIndex: i + 1,
        totalPhotos: images.length,
      });

      const {
        data: { text },
      } = await worker.recognize(images[i].dataUrl);

      if (text && text.trim()) {
        extractedParts.push(text.trim());
      }
    }

    onProgress?.({
      percent: 100,
      photoIndex: images.length,
      totalPhotos: images.length,
    });

    const combinedText = extractedParts.join('\n\n').trim();
    if (!combinedText) {
      const emptyErr = new Error('EMPTY_OCR');
      emptyErr.code = 'EMPTY_OCR';
      throw emptyErr;
    }

    const structured = autoStructureNotes(combinedText, { title, lang });
    return {
      rawText: combinedText,
      markdown: structured.markdown,
      suggestedTitle: structured.title,
      definitionsCount: structured.definitions.length,
    };
  } finally {
    await worker.terminate();
  }
}
