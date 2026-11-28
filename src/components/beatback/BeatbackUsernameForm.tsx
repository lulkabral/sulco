"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { ArrowUpRightIcon } from "@/components/Icons";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { validateUsername } from "@/lib/lastfm/validate";

type Props = {
  defaultValue?: string;
  /** "stage" adapta o campo para superfícies escuras (ex.: palco do Beatback). */
  variant?: "default" | "stage" | "beatback";
};

/** Campo em pílula arredondada para abrir direto o Beatback 2026 de um perfil do Last.fm. */
export function BeatbackUsernameForm({ defaultValue = "", variant = "default" }: Props) {
  const router = useRouter();
  const { b, t, href } = useBeatbackI18n();
  const inputId = useId();
  const errorId = useId();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateUsername(value);
    if (!result.ok) {
      setError(t.form.invalid);
      return;
    }
    setError(null);
    startSending(() => router.push(href(`/beatback/u/${encodeURIComponent(result.value)}`)));
  }

  const isStage = variant === "stage";
  const shellClass = isStage
    ? "border-stage-line bg-stage-card focus-within:border-amber focus-within:ring-amber/25"
    : "border-line-strong bg-card focus-within:border-terra focus-within:ring-terra/25";
  const inputClass = isStage
    ? "text-stage-ink placeholder:text-stage-faint"
    : "text-ink placeholder:text-ink-faint";
  const buttonClass = isStage
    ? "bg-amber text-amber-ink hover:bg-amber-hover"
    : "bg-cta text-cta-ink hover:bg-cta-hover";

  return (
    <form onSubmit={handleSubmit} noValidate className="flex w-full flex-col gap-2">
      <label htmlFor={inputId} className="sr-only">
        {t.form.label}
      </label>
      <div
        className={`flex items-center rounded-full border p-1.5 pl-4 shadow-sm transition-colors duration-200 ease-smooth focus-within:ring-2 ${shellClass}`}
      >
        <input
          id={inputId}
          name="username"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={t.form.placeholder}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          className={`min-w-0 flex-1 bg-transparent py-2 pr-2 text-base outline-none focus-visible:outline-none ${inputClass}`}
        />
        <button
          type="submit"
          disabled={sending}
          className={`group inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition duration-200 ease-smooth active:scale-[0.98] disabled:opacity-60 sm:px-5 ${buttonClass}`}
        >
          <span>{sending ? b.landing.sending : (variant === "beatback" ? b.entrance.submit : b.landing.submit)}</span>
          {!sending && (
            <ArrowUpRightIcon className="size-3.5 transition-transform duration-200 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          )}
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="px-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
