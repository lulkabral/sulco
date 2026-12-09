import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaixoteLab } from "@/components/caixote/CaixoteLab";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Bancada do desenho do Caixote: só existe no `npm run dev`; em produção, 404. */
export default function CaixoteLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CaixoteLab />;
}
