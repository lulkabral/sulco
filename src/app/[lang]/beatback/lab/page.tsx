import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BeatbackLab } from "@/components/beatback/player/BeatbackLab";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Bancada do player novo do Beatback: só existe no `npm run dev`; em produção, 404. */
export default function BeatbackLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <BeatbackLab />;
}
