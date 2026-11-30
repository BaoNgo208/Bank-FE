export const PROOF_IMAGE_TYPES = 'image/png,image/jpeg';
const MAX_BYTES = 5 * 1024 * 1024;

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];

/**
 * Checks a payment proof before anything is sent. Returns an empty string when it is acceptable.
 * The first bytes are read because a renamed file (for example WebP saved as .png) keeps its format.
 */
export async function proofImageError(file: File): Promise<string> {
  if (file.size === 0) return 'The file is empty.';
  if (file.size > MAX_BYTES) return 'The image must be 5MB or smaller.';
  const head = new Uint8Array(await file.slice(0, PNG.length).arrayBuffer());
  const startsWith = (signature: number[]) => signature.every((byte, i) => head[i] === byte);
  return startsWith(PNG) || startsWith(JPEG)
    ? ''
    : 'Only real PNG or JPG images are accepted (not WebP, HEIC or a renamed file).';
}
