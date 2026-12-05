import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { shortPeriodLabel } from "@/lib/period-label";
import { UI_PERIODS } from "@/lib/periods";
import { userPageHref, type Tab } from "@/lib/tabs";
import { PeriodCalendar } from "./PeriodCalendar";
import { PeriodPicker } from "./PeriodPicker";

type Props = {
  username: string;
  /** Período atual: um dos períodos do Last.fm ("7day"...), um mês ("2026-10"), um ano ou dias livres. */
  current: string;
  tab: Tab;
  /** Meses fechados desde o cadastro (do mais recente para o mais antigo). */
  months: string[];
  /** Anos desde o cadastro (o 1º é o corrente, "até agora"). */
  years: number[];
  /** Cadastro no Last.fm (timestamp em segundos), limite do calendário de dias. */
  registeredAt: number;
};

/**
 * Escolha de período ao lado das abas: um botão com o período atual ("30 dias ▾") que abre
 * a gaveta (celular) ou a janela (computador) com os períodos do Last.fm e o calendário
 * (meses, ano ou dias: PeriodCalendar). Tudo leva a /u/USERNAME?tab=...&period=...
 */
export async function PeriodSelector({ username, current, tab, months, years, registeredAt }: Props) {
  const { lang, t } = await getI18n();
  const label = shortPeriodLabel(current, years[0] ?? new Date().getFullYear(), lang);
  const pills = (
    <ul className="flex flex-wrap gap-2">
      {UI_PERIODS.map((p) => (
        <Pill
          key={p.value}
          href={userPageHref(username, tab, p.value, lang)}
          active={p.value === current}
          label={t.periods.short[p.value]}
          title={t.periods.long[p.value]}
        />
      ))}
    </ul>
  );

  return (
    <nav aria-label={t.profile.periodNav} className="ml-auto">
      <PeriodPicker label={label}>
        {pills}
        {years.length > 0 && (
          <PeriodCalendar
            username={username}
            tab={tab}
            current={current}
            months={months}
            years={years}
            registeredAt={registeredAt}
          />
        )}
      </PeriodPicker>
    </nav>
  );
}

type PillProps = {
  href: string;
  active: boolean;
  label: string;
  title?: string;
};

function Pill({ href, active, label, title }: PillProps) {
  return (
    <li className="shrink-0">
      <Link
        href={href}
        prefetch={false}
        aria-current={active ? "page" : undefined}
        title={title}
        scroll={false}
        className={
          "inline-block whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition duration-200 ease-smooth active:scale-[0.98] sm:text-sm " +
          (active
            ? "border-terra bg-terra font-bold text-terra-ink shadow-sm"
            : "border-line text-soft hover:border-ink-faint hover:text-ink")
        }
      >
        {label}
      </Link>
    </li>
  );
}
