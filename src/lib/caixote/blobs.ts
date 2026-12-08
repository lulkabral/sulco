// Imagens que a pessoa envia ao Caixote (capas e fundo): preparadas e guardadas só no navegador,
// no IndexedDB (o localStorage não comporta imagens). Nunca vão ao servidor.

const DB_NAME = "sulco-caixote";
const STORE = "images";

/** Lado da capa enviada depois do corte no quadrado. */
export const UPLOAD_COVER_PX = 1000;
/** Maior lado da imagem de fundo. */
export const UPLOAD_BACKGROUND_PX = 1600;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function putImage(id: string, blob: Blob): Promise<void> {
  await withStore("readwrite", (s) => s.put(blob, id));
}

export async function getImage(id: string): Promise<Blob | null> {
  try {
    const result = await withStore<Blob>("readonly", (s) => s.get(id));
    return result instanceof Blob ? result : null;
  } catch {
    return null;
  }
}

/** Apaga as imagens que o caixote não usa mais. */
export async function pruneImages(keep: ReadonlySet<string>): Promise<void> {
  try {
    const keys = (await withStore<IDBValidKey[]>("readonly", (s) => s.getAllKeys())) ?? [];
    const stale = keys.filter((k): k is string => typeof k === "string" && !keep.has(k));
    if (stale.length) await withStore("readwrite", (s) => stale.forEach((k) => s.delete(k)));
  } catch {
    // Sem IndexedDB (aba anônima em alguns navegadores): nada a limpar.
  }
}

/** Id novo para uma imagem enviada. */
export function newImageId(): string {
  return crypto.randomUUID();
}

/** Lê o arquivo escolhido como imagem. No iPhone, o próprio seletor já entrega JPEG (não HEIC). */
async function decode(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.88),
  );
}

/** Capa enviada: corta no quadrado (centro) e reduz para no máximo 1000 px. */
export async function prepareCover(file: Blob): Promise<Blob> {
  const img = await decode(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const out = Math.min(UPLOAD_COVER_PX, side);
  const c = document.createElement("canvas");
  c.width = out;
  c.height = out;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
  return toJpeg(c);
}

/** Imagem de fundo: mantém a proporção e reduz o maior lado para 1600 px. */
export async function prepareBackground(file: Blob): Promise<Blob> {
  const img = await decode(file);
  const k = Math.min(1, UPLOAD_BACKGROUND_PX / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return toJpeg(c);
}
