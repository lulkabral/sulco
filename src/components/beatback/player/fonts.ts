import { DM_Mono } from "next/font/google";

// DM Mono só no Beatback (rótulos pequenos, em caixa alta e espaçados). A DM Sans já vem do layout.
export const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
});
