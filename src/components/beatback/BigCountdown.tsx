"use client";

import { useBeatbackCountdown } from "./useBeatbackCountdown";

type Units = { d: string; h: string; m: string; s: string };

type Props = {
  units: Units;
  /** Nome do relógio para leitores de tela. */
  label: string;
  className?: string;
  cellClassName?: string;
  numClassName?: string;
  unitClassName?: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Contagem grande até a estreia do Beatback (dias, horas, minutos e segundos em blocos).
 * Calcula só no navegador; no servidor mostra "--" para não dar erro de hidratação.
 * `role="timer"` não anuncia cada segundo no leitor de tela.
 */
export function BigCountdown({ units, label, className, cellClassName, numClassName, unitClassName }: Props) {
  const parts = useBeatbackCountdown();
  const cells: [number | undefined, string][] = [
    [parts?.days, units.d],
    [parts?.hours, units.h],
    [parts?.minutes, units.m],
    [parts?.seconds, units.s],
  ];
  return (
    <div role="timer" aria-label={label} className={className}>
      {cells.map(([value, unit]) => (
        <div key={unit} className={cellClassName}>
          <span className={numClassName}>{value === undefined ? "--" : pad(value)}</span>
          <span className={unitClassName}>{unit}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Mostra `children` depois da estreia e `locked` antes. A estreia já passou, então o servidor (que
 * não sabe a hora) manda `children`. É só a tela: quem segura os dados antes da hora é o servidor.
 */
export function BeatbackGate({ children, locked }: { children: React.ReactNode; locked: React.ReactNode }) {
  const parts = useBeatbackCountdown();
  return <>{parts?.done === false ? locked : children}</>;
}
