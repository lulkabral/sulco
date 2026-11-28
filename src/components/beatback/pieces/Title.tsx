import type { ReactNode } from "react";
import { splitTitleAccent } from "@/lib/beatback/title";

type TitleProps = {
  /** Texto da linha; o ponto final (., ? ou …) sai na cor de destaque. Ou conteúdo rico. */
  children: ReactNode;
  on: boolean;
  /** Atraso da subida em ms (cascata entre linhas). */
  delay?: number;
  /** Título grande (11,5 cqw). */
  large?: boolean;
  className?: string;
};

/** TG: título que sobe linha a linha, em DM Sans 800. */
export function Title({ children, on, delay = 0, large, className = "" }: TitleProps) {
  let content = children;
  if (typeof children === "string") {
    const [body, mark] = splitTitleAccent(children);
    content = mark ? (
      <>
        {body}
        <span className="acc">{mark}</span>
      </>
    ) : (
      body
    );
  }
  return (
    <span className={`tl${large ? " l" : ""}${on ? " on" : ""} ${className}`.trim()}>
      <span style={{ transitionDelay: `${delay}ms` }}>{content}</span>
    </span>
  );
}

/** L: linha de texto que sobe por trás de uma máscara. */
export function Line({ children, on, delay = 0 }: { children: ReactNode; on: boolean; delay?: number }) {
  return (
    <span className={`ln${on ? " on" : ""}`}>
      <span style={{ transitionDelay: `${delay}ms` }}>{children}</span>
    </span>
  );
}

type ListHeaderProps = {
  on: boolean;
  /** "top 5 · nº 0417" (nunca o @). */
  kicker: string;
  /** "Minhas músicas" e "de 2026." (o 2026 em `<em>` sai cheio, na cor `y26`). */
  line1: ReactNode;
  line2: ReactNode;
};

/** LH: cabeçalho das listas ("beatback. top 5 · nº 0417" + título em duas linhas). */
export function ListHeader({ on, kicker, line1, line2 }: ListHeaderProps) {
  return (
    <div className="abs lh" style={{ top: "13.6cqh" }}>
      <p className={`lhk f${on ? " on" : ""}`}>
        <b>
          beatback<i>.</i>
        </b>
        <span>{kicker}</span>
      </p>
      <Title on={on} delay={100} large>
        {line1}
      </Title>
      <Title on={on} delay={240} large>
        {line2}
      </Title>
    </div>
  );
}

/** PF: rodapé fixo das listas ("beatback. · nº 0417" e "sulcofm.com.br"). */
export function ListFooter({ on, pressing, site, delay = 600 }: { on: boolean; pressing: string; site: string; delay?: number }) {
  return (
    <div className={`pft f${on ? " on" : ""}`} style={{ transitionDelay: `${delay}ms` }}>
      <span>
        beatback<i>.</i> · nº {pressing}
      </span>
      <span>{site}</span>
    </div>
  );
}
