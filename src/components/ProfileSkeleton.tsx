"use client";

import { VinylLoader } from "./VinylLoader";

/** Espaço reservado enquanto os dados chegam: blocos parados e o disco girando (docs/MARCA.md). */

function Bar({ className }: { className: string }) {
  return <div className={`rounded bg-card-2 ${className}`} />;
}

/** Ocupa uma tela inteira: o rodapé fica fora da vista e não pula quando o conteúdo chega. */
export function ListsSkeleton() {
  return (
    <div className="min-h-svh">
      <div className="flex min-h-64 items-center justify-center rounded-[28px] border border-stage-line bg-stage p-8 text-stage-ink">
        <VinylLoader />
      </div>
    </div>
  );
}

/** As mesmas medidas do topo de verdade (UserHeader) e da linha das abas. */
export function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div aria-hidden className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6 lg:mx-0 lg:mt-0">
        <div className="h-[120px] bg-card-2 sm:h-[170px] lg:rounded-[22px]" />
        <div className="relative -mt-[52px] flex items-start gap-3.5 px-4 sm:-mt-[72px] sm:gap-6 sm:px-6 lg:px-8">
          <div className="size-[104px] shrink-0 rounded-full bg-card-2 ring-[5px] ring-room sm:size-[150px]" />
          <div className="flex flex-col gap-2.5 pt-[62px] sm:pt-[90px]">
            <Bar className="h-10 w-40 sm:h-16 sm:w-64" />
            <Bar className="h-5 w-44" />
          </div>
        </div>
        <Bar className="mx-4 mt-4 h-[30px] w-64 sm:mx-6 lg:mx-8" />
      </div>
      <Bar className="h-9 w-full rounded-full sm:w-96" />
      <ListsSkeleton />
    </div>
  );
}
