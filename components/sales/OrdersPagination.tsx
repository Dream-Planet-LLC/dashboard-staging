"use client";

import { DesignIcon } from "./DesignIcon";

export function OrdersPagination({ page, pageSize, total, onChange, hasPrevious = page > 1, hasNext = page * pageSize < total }: { page: number; pageSize: number; total: number; onChange: (page: number) => void; hasPrevious?: boolean; hasNext?: boolean }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 text-[14px] leading-5 text-[#373737]">
    <p className="font-medium tracking-[0.06em]">SHOWING {total ? Math.min((page - 1) * pageSize + 1, total) : 0}-{Math.min(page * pageSize, total)} OF {total.toLocaleString()}</p>
    <div className="flex gap-4">
      <button type="button" aria-label="Previous orders page" disabled={!hasPrevious} onClick={() => onChange(page - 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F7F7] hover:bg-[#E4E4E4] disabled:cursor-not-allowed"><DesignIcon namespace="orders" name="chevron-left" size={16} /></button>
      <button type="button" aria-label="Next orders page" disabled={!hasNext} onClick={() => onChange(page + 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F7F7] hover:bg-[#E4E4E4] disabled:cursor-not-allowed"><DesignIcon namespace="orders" name="chevron-right" size={16} /></button>
    </div>
  </div>;
}
