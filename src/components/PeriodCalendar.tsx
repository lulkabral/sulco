"use client";

import { useState } from "react";
import type { Tab } from "@/lib/tabs";
import { DayRangePicker } from "./DayRangePicker";
import { MonthYearPicker } from "./MonthYearPicker";

type Props = {
  username: string;
  tab: Tab;
  current: string;
  months: string[];
  years: number[];
  registeredAt: number;
};

/**
 * Parte de baixo da janela de período: a grade de meses e ano (como sempre) e, depois de
 * um toque em "Escolher dias", o calendário de dias no lugar dela.
 */
export function PeriodCalendar({ username, tab, current, months, years, registeredAt }: Props) {
  const [mode, setMode] = useState<"months" | "days">("months");

  return mode === "days" ? (
    <DayRangePicker
      username={username}
      tab={tab}
      current={current}
      registeredAt={registeredAt}
      onBack={() => setMode("months")}
    />
  ) : (
    <MonthYearPicker
      username={username}
      tab={tab}
      current={current}
      months={months}
      years={years}
      onPickDays={() => setMode("days")}
    />
  );
}
