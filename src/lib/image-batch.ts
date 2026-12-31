// Fotos de artista e capas de álbum pedidas em lotes (rota /api/lastfm/images), para as grades
// grandes: 100 quadrados viram 10 pedidos, em vez de 100 (o site aceita 120 por minuto por pessoa).

/** Itens por pedido (a rota recusa mais que isso). */
export const IMAGE_BATCH = 10;

/** `album` vazio = foto do artista; senão, a capa do álbum. */
export type ImageRequest = { artist: string; album?: string };

/** Endereço do lote. Todos os itens são do mesmo tipo: só artistas ou só álbuns. */
export function imagesUrl(items: ImageRequest[]): string {
  const params = new URLSearchParams();
  for (const item of items) {
    params.append("artist", item.artist);
    if (item.album) params.append("album", item.album);
  }
  return `/api/lastfm/images?${params}`;
}

type Waiting = { item: ImageRequest; key: string; resolve: (url: string | null) => void };

/**
 * Junta os pedidos feitos ao mesmo tempo em lotes de até 10, um lote por vez (o servidor busca 3
 * itens de cada vez), na ordem em que chegaram. Cada item é pedido uma vez por visita; se o lote
 * falhar, os itens dele viram null e podem ser pedidos de novo depois.
 */
export function createImageBatcher(load: (url: string) => Promise<(string | null)[] | null>) {
  const known = new Map<string, Promise<string | null>>();
  let queue: Waiting[] = [];
  let running = false;

  async function run() {
    // Espera o resto dos pedidos do mesmo instante entrar na fila.
    await Promise.resolve();
    while (queue.length > 0) {
      const albums = Boolean(queue[0].item.album);
      const batch = queue.filter((w) => Boolean(w.item.album) === albums).slice(0, IMAGE_BATCH);
      queue = queue.filter((w) => !batch.includes(w));
      const images = await load(imagesUrl(batch.map((w) => w.item))).catch(() => null);
      batch.forEach((w, i) => {
        if (!images) known.delete(w.key);
        w.resolve(images?.[i] ?? null);
      });
    }
    running = false;
  }

  return function find(item: ImageRequest): Promise<string | null> {
    const key = `${item.artist}\u0000${item.album ?? ""}`;
    let found = known.get(key);
    if (!found) {
      found = new Promise((resolve) => queue.push({ item, key, resolve }));
      known.set(key, found);
      if (!running) {
        running = true;
        void run();
      }
    }
    return found;
  };
}
