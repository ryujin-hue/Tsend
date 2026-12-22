"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Home, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 text-center">
      <div className="max-w-md space-y-10">
        <div className="relative">
          <h1 className="text-[12rem] font-black text-sky-600/10 select-none">404</h1>
          <div className="absolute inset-0 flex items-center justify-center">
             <div className="h-24 w-24 rounded-3xl bg-white shadow-xl flex items-center justify-center text-sky-600 border border-slate-100">
                <Search className="h-10 w-10" />
             </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Halaman Tidak Ditemui</h2>
          <p className="text-slate-500 font-medium leading-relaxed">
            Halaman yang anda cari tiada atau telah dipindahkan.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <Button asChild className="flex-1 bg-sky-600 hover:bg-sky-700 h-14 rounded-2xl font-bold shadow-lg shadow-sky-500/10 gap-2">
            <Link href="/">
              <Home className="h-5 w-5" /> Laman Utama
            </Link>
          </Button>
          <Button type="button" variant="ghost" onClick={() => router.back()} className="flex-1 h-14 rounded-2xl font-bold text-slate-500 hover:bg-slate-100 gap-2">
            <ArrowLeft className="h-5 w-5" /> Kembali
          </Button>
        </div>
      </div>
    </div>
  );
}
