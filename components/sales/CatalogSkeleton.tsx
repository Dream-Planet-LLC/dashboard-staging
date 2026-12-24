import { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CatalogSkeletonVariant = "listing-table" | "category-table" | "listing-grid" | "category-grid" | "listing-detail" | "category-detail" | "listing-form" | "inventory" | "activity" | "picker" | "listing-rows";

function Block({ className }: { className?: string }) {
  return <div className={cn("rounded bg-[#E4E4E4]", className)} />;
}

function Table({ columns = 6, inventory = false }: { columns?: number; inventory?: boolean }) {
  const widths = inventory ? "20% 20% 20% 20% 20%" : columns === 6 ? "29.53% 15.85% 15.85% 15.85% 15.85% 7.07%" : "45.38% 15.85% 15.85% 15.85% 7.07%";
  return <div className="overflow-x-auto">
    <div className={inventory ? "min-w-[720px]" : "min-w-[800px]"}>
      <div className="grid h-10 items-center bg-[#F7F7F7]" style={{ gridTemplateColumns: widths }}>
        {Array.from({ length: columns }, (_, index) => <div key={index} className="px-3"><Block className="h-3 w-2/3" /></div>)}
      </div>
      <div className="pt-4">{Array.from({ length: 6 }, (_, row) => <div key={row} className="grid h-[76px] items-center border-b border-[#F1F1F1]" style={{ gridTemplateColumns: widths }}>
        <div className="flex items-center gap-3 px-3">{inventory ? <Block className="h-8 w-8 rounded-full" /> : <><Block className="h-12 w-12 shrink-0" /><Block className={cn("h-4", row % 2 ? "w-2/3" : "w-1/2")} /></>}</div>
        {Array.from({ length: columns - 1 }, (_, index) => <div key={index} className="px-3"><Block className={inventory ? index === columns - 2 ? "h-6 w-16" : "h-4 w-12" : index === columns - 2 ? "h-4 w-4 rounded-full" : index === columns - 3 ? "h-6 w-16" : "h-4 w-2/3"} /></div>)}
      </div>)}</div>
    </div>
  </div>;
}

function Cards({ category = false }: { category?: boolean }) {
  return <div className={cn("grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4", category ? "gap-5" : "gap-4")}>
    {Array.from({ length: 8 }, (_, index) => <div key={index} className={cn("overflow-hidden border border-[#E4E4E4]", category ? "rounded" : "rounded-lg")}>
      <Block className={cn("rounded-none", category ? "h-[140px]" : "h-40")} />
      <div className={cn("space-y-2 p-3", category ? "h-[72px]" : "h-[92px]")}><Block className="h-4 w-3/4" /><Block className="h-3 w-2/5" />{!category && <Block className="h-3 w-1/2" />}</div>
    </div>)}
  </div>;
}

function Metrics({ inventory = false }: { inventory?: boolean }) {
  return <div className={cn("grid gap-3", inventory ? "mb-8 grid-cols-2 lg:grid-cols-4" : "my-8 grid-cols-2 sm:grid-cols-3")}>
    {Array.from({ length: inventory ? 5 : 3 }, (_, index) => <div key={index} className={cn("space-y-3", inventory && "h-24 rounded border border-[#E4E4E4] bg-[#F7F7F7] px-2 py-4")}><Block className="h-3 w-24" /><Block className="h-7 w-16" /></div>)}
  </div>;
}

function Heading({ category = false }: { category?: boolean }) {
  return <div className="flex flex-wrap items-start justify-between gap-5">
    <div className="flex flex-1 items-start gap-6">{category && <Block className="h-[104px] w-40 shrink-0" />}<div className="w-full max-w-sm space-y-3"><Block className="h-8 w-3/4" /><Block className="h-4 w-1/2" />{category && <Block className="h-4 w-full" />}</div></div>
    <div className="flex gap-3"><Block className="h-8 w-24" /><Block className="h-8 w-28" /></div>
  </div>;
}

function Tabs() {
  return <div className="mb-6 flex h-[41px] items-start gap-8 overflow-hidden border-b border-[#F1F1F1]">{Array.from({ length: 4 }, (_, index) => <Block key={index} className="h-5 w-20 shrink-0" />)}</div>;
}

function Detail({ category = false }: { category?: boolean }) {
  return <>
    <div className="mt-3"><Heading category={category} /></div>
    {category ? <div className="mt-8"><Tabs /><div className="mb-5 flex justify-between gap-4"><Block className="h-8 w-[272px]" /><Block className="h-8 w-28" /></div><Table columns={5} /></div> : <>
      <Metrics /><Tabs />
      <div className="grid items-start gap-6 lg:max-w-[983px] lg:grid-cols-[420fr_539fr]">
        <div><Block className="h-[378px] w-full rounded-lg" /><div className="mt-3 flex gap-3">{Array.from({ length: 4 }, (_, index) => <Block key={index} className="h-20 w-20" />)}</div></div>
        <div className="space-y-6 rounded-lg border border-[#E4E4E4] px-4 py-6"><Block className="h-4 w-32" />{Array.from({ length: 6 }, (_, index) => <div key={index} className="flex gap-6"><Block className="h-4 w-[110px] shrink-0" /><Block className={cn("h-4", index % 2 ? "w-1/2" : "w-2/3")} /></div>)}<Block className="h-16 w-full" /></div>
      </div>
    </>}
  </>;
}

function FormField({ className, labelClassName }: { className?: string; labelClassName?: string }) {
  return <div><div className="mb-1 flex h-5 items-center"><Block className={cn("h-3 w-28", labelClassName)} /></div><Block className={cn("h-10 w-full rounded-[10px]", className)} /></div>;
}

function Form() {
  return <div className="pb-32">
    <div className="mb-6"><Block className="h-8 w-48" /></div>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,760fr)_minmax(0,320fr)]">
      <div className="min-w-0 space-y-6">
        <div className="rounded-lg border border-[#E4E4E4] p-4">
          <div className="mb-5 flex h-5 items-center"><Block className="h-4 w-36" /></div>
          <div className="space-y-5">
            <FormField />
            <FormField labelClassName="w-20" />
            <div><FormField className="h-11" labelClassName="w-20" /><div className="mt-1 flex min-h-7 items-start gap-1"><Block className="mt-1 h-4 w-4 shrink-0 rounded-full" /><Block className="mt-1 h-4 w-3/4" /></div></div>
            <FormField className="h-[140px] rounded-xl" labelClassName="w-24" />
            <div><FormField labelClassName="w-28" /><div className="mt-3 space-y-3"><FormField labelClassName="w-36" /><div className="grid gap-3 sm:grid-cols-2"><FormField labelClassName="w-36" /><FormField labelClassName="w-36" /></div></div></div>
          </div>
        </div>
        <div className="rounded-lg border border-[#E4E4E4] p-4">
          <div className="mb-5 flex h-5 items-center"><Block className="h-4 w-24" /></div>
          <Block className="mb-2 h-4 w-12" /><div className="flex flex-wrap gap-3">{Array.from({ length: 9 }, (_, index) => <Block key={index} className="h-6 w-6 rounded-full" />)}</div>
          <Block className="mt-2 h-4 w-24" /><Block className="mt-4 h-8 w-60 max-w-full rounded-lg" />
          <Block className="mb-2 mt-5 h-4 w-12" /><div className="flex flex-wrap gap-1.5">{Array.from({ length: 8 }, (_, index) => <Block key={index} className="h-7 w-16 rounded-md" />)}</div>
          <Block className="mt-3 h-4 w-3/4" /><div className="mt-5 max-w-[240px]"><FormField labelClassName="w-40" /><Block className="mt-1 h-3 w-full" /></div>
          <div className="mt-5 overflow-x-auto"><div className="min-w-[620px]">
            <div className="grid h-10 grid-cols-[48px_repeat(4,minmax(0,1fr))_48px] items-center bg-[#F7F7F7]">{Array.from({ length: 6 }, (_, index) => <div key={index} className="px-3"><Block className={index === 0 || index === 5 ? "h-4 w-4" : "h-3 w-12"} /></div>)}</div>
            {Array.from({ length: 3 }, (_, row) => <div key={row} className="grid h-[60px] grid-cols-[48px_repeat(4,minmax(0,1fr))_48px] items-center border-b border-[#F1F1F1]">
              <div className="px-3"><Block className="h-5 w-5" /></div><div className="px-3"><Block className="h-9 w-[88px] rounded-lg" /></div><div className="px-3"><Block className="h-6 w-6 rounded-full" /></div><div className="space-y-1 px-3"><Block className="h-9 w-full rounded-lg" /><Block className="h-2 w-16" /></div><div className="px-3"><Block className="h-9 w-full rounded-lg" /></div><div className="px-3"><Block className="h-5 w-5" /></div>
            </div>)}
          </div></div>
          <Block className="mt-3 h-9 w-full rounded-sm" />
        </div>
      </div>
      <div className="min-w-0 space-y-6">
        <div className="overflow-hidden rounded-lg border border-[#E4E4E4] px-4 py-6"><div className="mb-3 flex h-5 items-center"><Block className="h-4 w-32" /></div><Block className="h-[212px] w-full rounded-lg" /><div className="mt-3 flex gap-2 overflow-hidden">{Array.from({ length: 2 }, (_, index) => <Block key={index} className="h-[102px] w-[102px] shrink-0 rounded-sm" />)}</div></div>
        <div className="rounded-lg border border-[#E4E4E4] px-4 py-6"><div className="flex h-5 items-center"><Block className="h-4 w-36" /></div><div className="mt-1 space-y-2 py-1"><Block className="h-4 w-full" /><Block className="h-4 w-3/4" /></div><div className="mt-6 space-y-4"><FormField labelClassName="w-20" /><FormField labelClassName="w-20" /></div></div>
        <div className="space-y-3 rounded-lg bg-[#F7F7F7] p-4"><div className="flex h-5 items-center"><Block className="h-4 w-24" /></div><div className="flex min-h-[66px] items-center gap-2.5 rounded-md border border-[#E4E4E4] bg-white p-2.5"><Block className="h-11 w-14 shrink-0" /><div className="min-w-0 flex-1 space-y-2"><Block className="h-4 w-3/4" /><Block className="h-3 w-full" /></div><Block className="h-5 w-5 shrink-0" /></div></div>
        <div className="rounded-lg border border-[#E4E4E4] px-4 py-6"><div className="flex h-5 items-center justify-between"><Block className="h-4 w-20" /><Block className="h-5 w-9 rounded-full" /></div><div className="mt-1 space-y-1"><Block className="h-3 w-full" /><Block className="h-3 w-3/4" /></div></div>
      </div>
    </div>
    <div className="fixed inset-x-0 bottom-0 z-20 flex min-h-20 items-center justify-end gap-3 border-t border-[#E4E4E4] bg-white px-4 py-3 shadow-[0_-1px_2px_#122B690A] sm:h-20 sm:py-0 md:left-[226px] md:px-8"><Block className="h-8 w-[102px] rounded-lg" /><Block className="h-8 w-[74px] rounded-lg" /></div>
  </div>;
}

function Rows({ picker = false }: { picker?: boolean }) {
  return <div className="space-y-2">{Array.from({ length: picker ? 5 : 3 }, (_, index) => <div key={index} className={cn("flex items-center gap-3 p-3", picker ? "h-[66px] rounded-xl border border-[#E4E4E4]" : "h-16 border-b border-[#F1F1F1]")}>
    {picker && <Block className="h-5 w-5 shrink-0" />}<Block className="h-10 w-10 shrink-0" /><Block className="h-4 w-2/5" /><Block className="ml-auto h-4 w-14 shrink-0" />
  </div>)}</div>;
}

function Activity() {
  return <div className="space-y-6">{Array.from({ length: 4 }, (_, index) => <div key={index} className="flex gap-4"><Block className="mt-1 h-4 w-4 shrink-0 rounded-full" /><div className="flex-1 space-y-3"><Block className="h-4 w-40" /><Block className="h-3 w-56 max-w-full" /><Block className="h-3 w-3/5" /><Block className="h-3 w-2/5" /></div></div>)}</div>;
}

export function CatalogSkeleton({ variant, label = "Loading…" }: { variant: CatalogSkeletonVariant; label?: string }) {
  let content: ReactNode;
  switch (variant) {
    case "listing-table": content = <Table />; break;
    case "category-table": content = <Table columns={5} />; break;
    case "listing-grid": content = <Cards />; break;
    case "category-grid": content = <Cards category />; break;
    case "listing-detail": content = <Detail />; break;
    case "category-detail": content = <Detail category />; break;
    case "listing-form": content = <Form />; break;
    case "inventory": content = <><Metrics inventory /><Table columns={5} inventory /></>; break;
    case "activity": content = <Activity />; break;
    case "picker": content = <Rows picker />; break;
    case "listing-rows": content = <Rows />; break;
  }
  return <div role="status" className="w-full"><span className="sr-only">{label}</span><div aria-hidden="true" className="motion-safe:animate-pulse">{content}</div></div>;
}
