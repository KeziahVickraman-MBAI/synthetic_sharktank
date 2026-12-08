// A tiny zip writer for the matched-pair download: binary files, no compression (the STORE
// method), UTF-8 names. Enough for a handful of STL and text files; nothing else needs it.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array | ArrayBuffer | string;
}

/** The bytes of a zip archive holding these files, in order. */
export function zipBytes(entries: ZipEntry[], when = new Date()): Uint8Array<ArrayBuffer> {
  const text = new TextEncoder();
  const files = entries.map((e) => ({ name: text.encode(e.name.replace(/^\/+/, "")), data: typeof e.data === "string" ? text.encode(e.data) : e.data instanceof Uint8Array ? e.data : new Uint8Array(e.data) }));
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((Math.max(1980, when.getFullYear()) - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const total = files.reduce((n, f) => n + 30 + f.name.length + f.data.length + 46 + f.name.length, 22);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let at = 0;
  const directory: { offset: number; crc: number; file: (typeof files)[number] }[] = [];

  for (const file of files) {
    const crc = crc32(file.data);
    directory.push({ offset: at, crc, file });
    view.setUint32(at, 0x04034b50, true); // local file header
    view.setUint16(at + 4, 20, true); // version needed
    view.setUint16(at + 6, 0x0800, true); // names are UTF-8
    view.setUint16(at + 8, 0, true); // stored, not compressed
    view.setUint16(at + 10, time, true);
    view.setUint16(at + 12, date, true);
    view.setUint32(at + 14, crc, true);
    view.setUint32(at + 18, file.data.length, true);
    view.setUint32(at + 22, file.data.length, true);
    view.setUint16(at + 26, file.name.length, true);
    view.setUint16(at + 28, 0, true);
    out.set(file.name, at + 30);
    out.set(file.data, at + 30 + file.name.length);
    at += 30 + file.name.length + file.data.length;
  }

  const start = at;
  for (const { offset, crc, file } of directory) {
    view.setUint32(at, 0x02014b50, true); // central directory entry
    view.setUint16(at + 4, 20, true);
    view.setUint16(at + 6, 20, true);
    view.setUint16(at + 8, 0x0800, true);
    view.setUint16(at + 10, 0, true);
    view.setUint16(at + 12, time, true);
    view.setUint16(at + 14, date, true);
    view.setUint32(at + 16, crc, true);
    view.setUint32(at + 20, file.data.length, true);
    view.setUint32(at + 24, file.data.length, true);
    view.setUint16(at + 28, file.name.length, true);
    view.setUint32(at + 42, offset, true); // extra, comment, disk, attributes stay 0
    out.set(file.name, at + 46);
    at += 46 + file.name.length;
  }

  view.setUint32(at, 0x06054b50, true); // end of central directory
  view.setUint16(at + 8, files.length, true);
  view.setUint16(at + 10, files.length, true);
  view.setUint32(at + 12, at - start, true);
  view.setUint32(at + 16, start, true);
  return out;
}
