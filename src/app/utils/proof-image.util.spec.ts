import { proofImageError } from './proof-image.util';

const file = (bytes: number[], name = 'proof.png') => new File([new Uint8Array(bytes)], name);

describe('proofImageError', () => {
  it('accepts real PNG and JPEG files', async () => {
    expect(await proofImageError(file([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('');
    expect(await proofImageError(file([0xff, 0xd8, 0xff, 0xe0], 'proof.jpg'))).toBe('');
  });

  it('rejects a WebP file renamed to png', async () => {
    const webp = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
    expect(await proofImageError(file(webp))).toContain('PNG or JPG');
  });

  it('rejects empty and oversized files', async () => {
    expect(await proofImageError(file([]))).toContain('empty');
    expect(await proofImageError(file(new Array(5 * 1024 * 1024 + 1).fill(0)))).toContain('5MB');
  });
});
