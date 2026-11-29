// Protocolo NDJSON do carregamento do Beatback em 1 única chamada HTTP (/api/lastfm/beatback).
// Cada linha JSON leva ou um passo de progresso, ou os dados finais, ou um código de erro.

import { ERROR_CODES, type ErrorCode } from "@/lib/lastfm/types";
import { BeatbackLoadError, type BeatbackData, type BeatbackProgress, type BeatbackStep } from "./loader";

export type BeatbackStreamEvent =
  | { type: "progress"; step: BeatbackStep; pct: number }
  | { type: "done"; data: BeatbackData }
  | { type: "error"; code: ErrorCode };

/** Serializa um evento do stream numa única linha NDJSON. */
export function encodeStreamEvent(event: BeatbackStreamEvent): string {
  return `${JSON.stringify(event)}\n`;
}

/** Quebra um pedaço de texto em eventos completos e devolve o resto incompleto para o próximo pedaço. */
export function parseStreamChunk(buffer: string, chunk: string): { events: BeatbackStreamEvent[]; rest: string } {
  const combined = buffer + chunk;
  const lines = combined.split("\n");
  const rest = lines.pop() ?? "";
  const events: BeatbackStreamEvent[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as BeatbackStreamEvent;
      if (parsed && typeof parsed === "object" && typeof parsed.type === "string") {
        events.push(parsed);
      }
    } catch {
      // Linha corrompida é ignorada; se faltar o evento "done", o leitor devolve LASTFM_DOWN.
    }
  }
  return { events, rest };
}

function asErrorCode(raw: unknown): ErrorCode {
  return typeof raw === "string" && (ERROR_CODES as readonly string[]).includes(raw) ? (raw as ErrorCode) : "LASTFM_DOWN";
}

/** Lê o stream NDJSON devolvido pelo servidor, atualizando a barra a cada evento de progresso. */
export async function readBeatbackStream(
  stream: ReadableStream<Uint8Array>,
  onProgress: (p: BeatbackProgress) => void,
  signal: AbortSignal,
): Promise<BeatbackData> {
  const reader = stream.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let result: BeatbackData | null = null;

  const processEvents = (events: BeatbackStreamEvent[]) => {
    for (const ev of events) {
      if (ev.type === "progress") {
        onProgress({ step: ev.step, pct: ev.pct });
      } else if (ev.type === "error") {
        throw new BeatbackLoadError(asErrorCode(ev.code));
      } else if (ev.type === "done") {
        result = ev.data;
      }
    }
  };

  try {
    while (true) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        const { events, rest } = parseStreamChunk(buffer, decoder.decode(value, { stream: true }));
        buffer = rest;
        processEvents(events);
      }
    }
    const tail = buffer + decoder.decode();
    if (tail.trim()) {
      const { events } = parseStreamChunk("", `${tail}\n`);
      processEvents(events);
    }
  } catch (err) {
    if (signal.aborted) throw err;
    if (err instanceof BeatbackLoadError) throw err;
    throw new BeatbackLoadError("LASTFM_DOWN");
  } finally {
    if (signal.aborted) void reader.cancel().catch(() => {});
    reader.releaseLock();
  }

  if (!result) throw new BeatbackLoadError("LASTFM_DOWN");
  return result;
}

/** Carrega o Beatback de um perfil em 1 única chamada HTTP em streaming (progresso contínuo). */
export async function loadBeatbackStream(
  username: string,
  onProgress: (p: BeatbackProgress) => void,
  signal: AbortSignal,
): Promise<BeatbackData> {
  onProgress({ step: "charts", pct: 6 });

  let res: Response;
  try {
    res = await fetch(`/api/lastfm/beatback?${new URLSearchParams({ user: username })}`, { signal });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new BeatbackLoadError("LASTFM_DOWN");
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: unknown } } | null;
    throw new BeatbackLoadError(asErrorCode(body?.error?.code));
  }
  if (!res.body) {
    throw new BeatbackLoadError("LASTFM_DOWN");
  }

  return readBeatbackStream(res.body, onProgress, signal);
}
