export interface ExtractedZipFile {
  file: File;
  path: string;
}

const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const MAX_EXTRACTED_BYTES = 150 * 1024 * 1024;
const MAX_ENTRIES = 250;

function safePath(path: string): string | null {
  const normalized = path.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) return null;
  const parts = normalized.split("/");
  if (parts.some((part) => part === ".." || part === ".")) return null;
  return normalized;
}

async function inflateRaw(data: Uint8Array): Promise<Blob> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Pelayar ini tidak menyokong ZIP deflate. Cuba Chrome versi terkini.");
  }
  try {
    const stream = new Blob([data as BlobPart]).stream().pipeThrough(
      new DecompressionStream("deflate-raw")
    );
    return await new Response(stream).blob();
  } catch {
    throw new Error("Gagal mengekstrak ZIP. Arkib mungkin rosak atau menggunakan kaedah mampatan yang tidak disokong.");
  }
}

export async function extractZip(file: File): Promise<ExtractedZipFile[]> {
  if (!file.name.toLowerCase().endsWith(".zip")) throw new Error("Pilih fail .zip sahaja.");
  if (file.size > MAX_ARCHIVE_BYTES) throw new Error("ZIP melebihi had 50 MiB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minEocd = Math.max(0, bytes.length - 65557);
  let eocd = -1;

  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Struktur ZIP tidak sah: rekod direktori tidak ditemui.");

  const entryCount = view.getUint16(eocd + 10, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (entryCount > MAX_ENTRIES) throw new Error("ZIP mengandungi terlalu banyak item (maksimum 250).");
  if (entryCount === 0xffff || centralOffset === 0xffffffff) {
    throw new Error("ZIP64 belum disokong. Gunakan ZIP standard.");
  }

  const decoder = new TextDecoder();
  const results: ExtractedZipFile[] = [];
  let cursor = centralOffset;
  let totalUncompressed = 0;

  for (let index = 0; index < entryCount; index++) {
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("Direktori ZIP rosak.");
    }

    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const nextCursor = nameStart + nameLength + extraLength + commentLength;
    if (nextCursor > bytes.length) throw new Error("Metadata direktori ZIP tidak lengkap.");
    const name = decoder.decode(bytes.slice(nameStart, nameStart + nameLength));
    cursor = nextCursor;

    if (flags & 1) throw new Error("ZIP berkata laluan/encrypted tidak disokong.");
    const path = safePath(name);
    if (!path) continue;
    if (path.endsWith("/")) continue;
    if (uncompressedSize > 50 * 1024 * 1024) {
      throw new Error(`Fail ${path} melebihi had 50 MiB.`);
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_EXTRACTED_BYTES) {
      throw new Error("Jumlah kandungan ZIP melebihi had 150 MiB.");
    }
    if (compressedSize > 0 && uncompressedSize / compressedSize > 100) {
      throw new Error(`Nisbah mampatan luar biasa dikesan pada ${path}. Arkib dihentikan demi keselamatan.`);
    }

    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error(`Header fail tidak sah: ${path}`);
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.length) throw new Error(`Data ZIP tidak lengkap: ${path}`);
    const compressed = bytes.slice(dataStart, dataEnd);

    let content: Blob;
    if (method === 0) {
      content = new Blob([compressed as BlobPart]);
    } else if (method === 8) {
      content = await inflateRaw(compressed);
    } else {
      throw new Error(`Kaedah mampatan tidak disokong untuk ${path}.`);
    }
    if (content.size !== uncompressedSize) throw new Error(`Saiz hasil ekstrak tidak sepadan: ${path}`);

    const leafName = path.split("/").pop() || "file";
    const mime = leafName.toLowerCase().endsWith(".jpg") || leafName.toLowerCase().endsWith(".jpeg")
      ? "image/jpeg"
      : leafName.toLowerCase().endsWith(".png")
      ? "image/png"
      : leafName.toLowerCase().endsWith(".gif")
      ? "image/gif"
      : leafName.toLowerCase().endsWith(".webp")
      ? "image/webp"
      : leafName.toLowerCase().endsWith(".mp4")
      ? "video/mp4"
      : leafName.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : "application/octet-stream";
    results.push({
      path,
      file: new File([content], leafName, { type: mime, lastModified: Date.now() }),
    });
  }

  if (!results.length) throw new Error("ZIP tidak mengandungi fail yang boleh diekstrak.");
  return results;
}
