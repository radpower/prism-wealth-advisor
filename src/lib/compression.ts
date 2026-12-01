import imageCompression from 'browser-image-compression';

// 700 KB binário (~933 KB em Base64) — cabe com folga no limite de 1 MiB do Firestore (Plano Spark grátis)
export const MAX_FILE_SIZE_BYTES = 700 * 1024;

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
] as const;

export interface PreparedReceiptFile {
  file: File;
  originalSize: number;
  finalSize: number;
  wasCompressed: boolean;
}

function inferNormalizedMime(file: File): string | null {
  const rawType = file.type.trim().toLowerCase();
  if (rawType === 'image/jpg') return 'image/jpeg';
  if ((ALLOWED_MIME_TYPES as readonly string[]).includes(rawType)) return rawType;

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.heic')) return 'image/heic';
  if (lowerName.endsWith('.heif')) return 'image/heif';

  if (rawType.startsWith('image/')) return 'image/jpeg';
  return null;
}

export async function prepareReceiptFile(inputFile: File): Promise<PreparedReceiptFile> {
  const detectedMime = inferNormalizedMime(inputFile);

  if (!detectedMime) {
    throw new Error('Formato não suportado. Envia uma imagem (JPG, PNG, WebP, HEIC) ou PDF.');
  }

  if (detectedMime === 'application/pdf') {
    if (inputFile.size > MAX_FILE_SIZE_BYTES) {
      throw new Error(
        'O PDF excede 700 KB (limite do Plano Spark gratuito). Tira uma captura de ecrã/foto do comprovativo — ela é comprimida automaticamente!'
      );
    }
    const normalizedPdf =
      inputFile.type === 'application/pdf'
        ? inputFile
        : new File([inputFile], inputFile.name || 'comprovativo.pdf', { type: 'application/pdf' });
    return {
      file: normalizedPdf,
      originalSize: inputFile.size,
      finalSize: normalizedPdf.size,
      wasCompressed: false,
    };
  }

  // Comprime fotografias mantendo ótima legibilidade (~100-250 KB em WebP ou JPEG)
  try {
    let compressedBlob = await imageCompression(inputFile, {
      maxSizeMB: 0.32,
      maxWidthOrHeight: 1440,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.78,
    });

    if (compressedBlob.size > 650 * 1024) {
      compressedBlob = await imageCompression(inputFile, {
        maxSizeMB: 0.22,
        maxWidthOrHeight: 1100,
        useWebWorker: true,
        fileType: 'image/webp',
        initialQuality: 0.65,
      });
    }

    const rawOutType = compressedBlob.type.trim().toLowerCase();
    const outMime =
      rawOutType === 'image/jpg'
        ? 'image/jpeg'
        : (ALLOWED_MIME_TYPES as readonly string[]).includes(rawOutType)
        ? rawOutType
        : 'image/webp';

    const ext = outMime === 'image/jpeg' ? 'jpg' : outMime === 'image/png' ? 'png' : 'webp';
    const baseName = inputFile.name.replace(/\.[^.]+$/, '') || 'comprovativo';
    const compressedFile = new File([compressedBlob], `${baseName}.${ext}`, { type: outMime });

    if (compressedFile.size > MAX_FILE_SIZE_BYTES) {
      throw new Error(
        'Mesmo após compressão a imagem excede 700 KB. Tenta recortar ou tirar outra foto.'
      );
    }

    return {
      file: compressedFile,
      originalSize: inputFile.size,
      finalSize: compressedFile.size,
      wasCompressed: compressedFile.size < inputFile.size,
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes('700 KB')) {
      throw err;
    }
    if (inputFile.size > MAX_FILE_SIZE_BYTES) {
      throw new Error('Não foi possível comprimir esta imagem abaixo de 700 KB.');
    }
    const normalizedFallback = new File(
      [inputFile],
      inputFile.name || 'comprovativo.jpg',
      { type: detectedMime }
    );
    return {
      file: normalizedFallback,
      originalSize: inputFile.size,
      finalSize: normalizedFallback.size,
      wasCompressed: false,
    };
  }
}
