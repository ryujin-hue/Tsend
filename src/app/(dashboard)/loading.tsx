"use client";

import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
      <div className="h-11 w-11 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-center">
        <Loader2 className="h-5 w-5 text-sky-600 animate-spin" />
      </div>
      <p className="text-xs font-medium text-slate-500">Memuatkan...</p>
    </div>
  );
}
