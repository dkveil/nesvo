import { claudeBrowserServerName } from './browser-extension';

const record = (v: unknown): Record<string, unknown> | undefined =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : undefined;

export function screenshotRequest(tool: unknown, input: unknown): boolean {
  const args = record(input);
  return (
    tool === 'mcp__' + claudeBrowserServerName + '__computer' &&
    args?.action === 'screenshot' &&
    typeof args.tabId === 'number' &&
    Number.isSafeInteger(args.tabId) &&
    args.tabId >= 0 &&
    Object.keys(args).every(k => k === 'action' || k === 'tabId')
  );
}

export type BrowserScreenshot = { bytes: Buffer; extension: 'png' | 'jpg' };
const dimensions = (w: number, h: number) =>
  w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 16_777_216;
export function screenshotFormat(
  bytes: Buffer,
): BrowserScreenshot['extension'] | null {
  if (bytes.length < 32 || bytes.length > 700_000) return null;
  if (
    bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    bytes.readUInt32BE(8) === 13 &&
    bytes.toString('ascii', 12, 16) === 'IHDR' &&
    dimensions(bytes.readUInt32BE(16), bytes.readUInt32BE(20))
  ) {
    let idat = false;
    for (let i = 8; i + 12 <= bytes.length;) {
      const length = bytes.readUInt32BE(i);
      const type = bytes.toString('ascii', i + 4, i + 8);
      i += length + 12;
      if (i > bytes.length) return null;
      if (type === 'IDAT' && length > 0) idat = true;
      if (type === 'IEND')
        return idat && length === 0 && i === bytes.length ? 'png' : null;
    }
  }
  if (
    bytes.readUInt16BE(0) === 0xffd8 &&
    bytes.readUInt16BE(bytes.length - 2) === 0xffd9
  ) {
    let frame = false;
    for (let i = 2; i + 4 <= bytes.length && bytes[i] === 255;) {
      const marker = bytes[i + 1];
      if (marker === 255) {
        i++;
        continue;
      }
      const length = bytes.readUInt16BE(i + 2);
      if (length < 2 || i + length + 2 > bytes.length) return null;
      if (marker === 192 || marker === 193 || marker === 194)
        frame =
          length >= 8 &&
          dimensions(bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5));
      if (marker === 218) return frame ? 'jpg' : null;
      i += 2 + length;
    }
  }
  return null;
}

export function browserScreenshot(
  content: unknown,
): BrowserScreenshot | undefined {
  if (!Array.isArray(content)) return;
  for (const part of content) {
    const block = record(part);
    if (block?.type !== 'image') continue;
    const source = record(block.source);
    const data = source?.type === 'base64' ? source.data : block.data;
    const mime = source?.type === 'base64' ? source.media_type : block.mimeType;
    if (
      (mime !== 'image/png' && mime !== 'image/jpeg') ||
      typeof data !== 'string' ||
      data.length > 934_000
    )
      continue;
    const bytes = Buffer.from(data, 'base64');
    if (bytes.toString('base64') !== data) continue;
    const extension = screenshotFormat(bytes);
    if (
      extension &&
      mime === (extension === 'png' ? 'image/png' : 'image/jpeg')
    )
      return { bytes, extension };
  }
}
