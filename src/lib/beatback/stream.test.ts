import { describe, expect, it, vi } from "vitest";
import { BeatbackLoadError, type BeatbackData, type BeatbackProgress } from "./loader";
import { encodeStreamEvent, parseStreamChunk, readBeatbackStream } from "./stream";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(enc.encode(c));
      controller.close();
    },
  });
}

const FAKE_DATA = { year: 2026, empty: true } as unknown as BeatbackData;

describe("beatback/stream", () => {
  it("parseia linhas divididas entre múltiplos pedaços de rede", () => {
    const line1 = encodeStreamEvent({ type: "progress", step: "charts", pct: 18 });
    const line2 = encodeStreamEvent({ type: "progress", step: "covers", pct: 44 });
    const cut = Math.floor(line1.length / 2);

    const a = parseStreamChunk("", line1.slice(0, cut));
    expect(a.events).toEqual([]);
    const b = parseStreamChunk(a.rest, line1.slice(cut) + line2);
    expect(b.rest).toBe("");
    expect(b.events).toEqual([
      { type: "progress", step: "charts", pct: 18 },
      { type: "progress", step: "covers", pct: 44 },
    ]);
  });

  it("lê progresso contínuo e devolve os dados finais no evento done", async () => {
    const seen: BeatbackProgress[] = [];
    const payload =
      encodeStreamEvent({ type: "progress", step: "charts", pct: 20 }) +
      encodeStreamEvent({ type: "progress", step: "moments", pct: 95 }) +
      encodeStreamEvent({ type: "done", data: FAKE_DATA });
    const mid = Math.floor(payload.length / 2);

    const data = await readBeatbackStream(
      streamOf([payload.slice(0, mid), payload.slice(mid)]),
      (p) => seen.push(p),
      new AbortController().signal,
    );
    expect(data).toEqual(FAKE_DATA);
    expect(seen).toEqual([
      { step: "charts", pct: 20 },
      { step: "moments", pct: 95 },
    ]);
  });

  it("propaga erro tipado enviado pelo servidor", async () => {
    const payload =
      encodeStreamEvent({ type: "progress", step: "charts", pct: 12 }) +
      encodeStreamEvent({ type: "error", code: "USER_NOT_FOUND" });

    await expect(
      readBeatbackStream(streamOf([payload]), vi.fn(), new AbortController().signal),
    ).rejects.toMatchObject({ name: "BeatbackLoadError", code: "USER_NOT_FOUND" });
  });

  it("falha com LASTFM_DOWN se o stream fechar antes do evento done", async () => {
    const payload = encodeStreamEvent({ type: "progress", step: "charts", pct: 30 });
    try {
      await readBeatbackStream(streamOf([payload]), vi.fn(), new AbortController().signal);
      expect.unreachable("deveria lançar BeatbackLoadError");
    } catch (err) {
      expect(err).toBeInstanceOf(BeatbackLoadError);
      expect((err as BeatbackLoadError).code).toBe("LASTFM_DOWN");
    }
  });
});
