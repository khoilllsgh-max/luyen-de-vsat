import { VsatExam } from '../types/exam';

/**
 * Compresses a base64 data URL image using an offscreen canvas with a white
 * background (so transparent PNG diagrams stay crisp in JPEG).
 * Always resolves within 3.5 seconds so malformed images can never stall saving.
 */
export async function compressDataUrlImage(
  dataUrl: string,
  maxDimension = 1100,
  quality = 0.82,
  allowRasterizeSvg = false
): Promise<string> {
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    !dataUrl.startsWith('data:image/')
  ) {
    return dataUrl;
  }

  if (dataUrl.startsWith('data:image/svg+xml') && !allowRasterizeSvg) {
    return dataUrl;
  }

  // Skip already tiny images (< 30KB) unless aggressive compression is requested
  if (dataUrl.length < 30_000 && maxDimension >= 1000 && quality >= 0.78) {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    let settled = false;
    const finish = (result: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(dataUrl), 3500);

    const img = new Image();
    img.onerror = () => finish(dataUrl);
    img.onload = () => {
      try {
        let { width, height } = img;
        if (!width || !height) {
          finish(dataUrl);
          return;
        }
        const ratio = Math.min(1, maxDimension / width, maxDimension / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(dataUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const compressed = canvas.toDataURL('image/jpeg', quality);
        finish(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        finish(dataUrl);
      }
    };
    img.src = dataUrl;
  });
}

export function estimateJsonBytes(value: unknown): number {
  try {
    return new Blob([JSON.stringify(value)]).size;
  } catch {
    return JSON.stringify(value).length * 2;
  }
}

const SINGLE_IMAGE_TIERS: Array<{ maxDimension: number; quality: number }> = [
  { maxDimension: 1200, quality: 0.84 },
  { maxDimension: 960, quality: 0.74 },
  { maxDimension: 760, quality: 0.64 },
  { maxDimension: 580, quality: 0.54 },
  { maxDimension: 420, quality: 0.44 },
  { maxDimension: 300, quality: 0.36 },
];

/**
 * Ensures a single embedded data-URL image fits under maxBytes (default 580KB)
 * so it can always be stored cleanly inside a single Firestore media document.
 */
export async function compressSingleImageToLimit(
  dataUrl: string,
  maxBytes = 580_000
): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  let current = dataUrl;
  if (estimateJsonBytes(current) <= maxBytes) {
    return current;
  }

  for (const tier of SINGLE_IMAGE_TIERS) {
    current = await compressDataUrlImage(current, tier.maxDimension, tier.quality, true);
    if (estimateJsonBytes(current) <= maxBytes) {
      return current;
    }
  }

  return current;
}

async function compressExamImagesAtTier(
  exam: VsatExam,
  maxDimension: number,
  quality: number,
  allowRasterizeSvg = false
): Promise<VsatExam> {
  const cache = new Map<string, string>();
  const compressOnce = async (src: string | undefined): Promise<string | undefined> => {
    if (!src || !src.startsWith('data:image/')) return src;
    const cached = cache.get(src);
    if (cached !== undefined) return cached;
    const next = await compressDataUrlImage(src, maxDimension, quality, allowRasterizeSvg);
    cache.set(src, next);
    return next;
  };

  const [part1, part2, part3, part4] = await Promise.all([
    Promise.all(
      exam.part1.map(async (q) => ({
        ...q,
        ...(q.image ? { image: await compressOnce(q.image) } : {}),
      }))
    ),
    Promise.all(
      exam.part2.map(async (q) => ({
        ...q,
        ...(q.image ? { image: await compressOnce(q.image) } : {}),
        ...(q.groupImage ? { groupImage: await compressOnce(q.groupImage) } : {}),
      }))
    ),
    Promise.all(
      exam.part3.map(async (q) => ({
        ...q,
        ...(q.image ? { image: await compressOnce(q.image) } : {}),
      }))
    ),
    Promise.all(
      exam.part4.map(async (q) => ({
        ...q,
        ...(q.image ? { image: await compressOnce(q.image) } : {}),
      }))
    ),
  ]);

  return {
    ...exam,
    part1,
    part2,
    part3,
    part4,
  };
}

const COMPRESSION_TIERS: Array<{ maxDimension: number; quality: number; svg?: boolean }> = [
  { maxDimension: 1024, quality: 0.78 },
  { maxDimension: 820, quality: 0.68 },
  { maxDimension: 640, quality: 0.58, svg: true },
  { maxDimension: 500, quality: 0.48, svg: true },
  { maxDimension: 380, quality: 0.4, svg: true },
  { maxDimension: 280, quality: 0.34, svg: true },
];

/**
 * Progressively compresses embedded data-URL images in an exam so the full
 * document fits within a target byte budget.
 */
export async function optimizeExamImagesForStorage(
  exam: VsatExam,
  targetMaxBytes = 680_000
): Promise<VsatExam> {
  let current = exam;
  if (estimateJsonBytes(current) <= targetMaxBytes) {
    return current;
  }

  for (const tier of COMPRESSION_TIERS) {
    current = await compressExamImagesAtTier(
      current,
      tier.maxDimension,
      tier.quality,
      Boolean(tier.svg)
    );
    if (estimateJsonBytes(current) <= targetMaxBytes) {
      return current;
    }
  }

  return current;
}
