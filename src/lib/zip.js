// Giải nén file .zip ngay trong Cloudflare Worker, không cần thư viện ngoài.
// Hỗ trợ kiểu nén phổ biến nhất (Stored và Deflate) mà Windows, macOS, các công cụ AI đều dùng.

async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export class ZipError extends Error {}

/**
 * @param {ArrayBuffer} buf
 * @param {{maxEntries:number, maxTotal:number}} limits
 * @returns {Promise<{path:string, data:Uint8Array}[]>}
 */
export async function unzip(buf, { maxEntries = 1000, maxTotal = 100 * 1024 * 1024 } = {}) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(buf);
  // Tìm "End of central directory"
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError('bad_zip');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  if (count > maxEntries) throw new ZipError('too_many_files');

  const out = [];
  let total = 0;
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (p + 46 > u8.length || dv.getUint32(p, true) !== 0x02014b50) throw new ZipError('bad_zip');
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true);
    const elen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + elen + clen;

    if (name.endsWith('/')) continue; // thư mục
    if (flags & 1) throw new ZipError('encrypted');
    total += usize;
    if (total > maxTotal) throw new ZipError('too_big');

    if (dv.getUint32(local, true) !== 0x04034b50) throw new ZipError('bad_zip');
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const raw = u8.subarray(start, start + csize);
    let data;
    if (method === 0) data = raw.slice();
    else if (method === 8) data = await inflateRaw(raw);
    else throw new ZipError('unsupported');
    out.push({ path: name.replace(/\\/g, '/'), data });
  }
  return out;
}
