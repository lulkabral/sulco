"use client";

// Peças pequenas do Caixote: grupo de opções em pílulas e o aviso que some sozinho.

import type { ReactNode } from "react";

export function OptionGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  aside,
  note,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  aside?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3 text-xs font-bold uppercase tracking-[0.12em] text-stage-faint">
        <span>{label}</span>
        {aside}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={String(o.id)}
            type="button"
            aria-pressed={o.id === value}
            onClick={() => onChange(o.id)}
            className={
              "min-h-10 rounded-full border px-3.5 text-sm font-bold transition-colors duration-200 ease-smooth focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink " +
              (o.id === value
                ? "border-stage-ink bg-stage-ink text-stage"
                : "border-stage-line text-stage-soft hover:border-stage-faint hover:text-stage-ink")
            }
          >
            {o.label}
          </button>
        ))}
      </div>
      {note && <p className="mt-2 text-xs text-stage-soft">{note}</p>}
    </fieldset>
  );
}

/** Aviso curto embaixo da tela (lido pelo leitor de tela). */
export function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        "pointer-events-none fixed bottom-5 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full text-center bg-ink px-4 py-2.5 text-sm font-bold text-room shadow-lg transition-opacity duration-200 motion-reduce:transition-none " +
        (message ? "opacity-100" : "opacity-0")
      }
    >
      {message}
    </div>
  );
}

export const btn =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-bold transition-colors duration-200 ease-smooth focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink disabled:opacity-45";
export const btnQuiet = `${btn} border-stage-line text-stage-ink hover:border-stage-faint`;
export const btnMain = `${btn} border-amber bg-amber text-amber-ink hover:bg-amber-hover`;
