"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Home, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-foreground">
      <div className="max-w-md space-y-8">
        <div className="relative">
          <h1 className="select-none text-[10rem] font-black leading-none text-primary/10 sm:text-[12rem]">404</h1>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-xl sm:h-24 sm:w-24">
              <Search className="h-9 w-9 sm:h-10 sm:w-10" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-3xl font-bold tracking-tight">Halaman Tidak Ditemui</h2>
          <p className="font-medium leading-relaxed text-muted-foreground">
            Halaman yang anda cari tiada atau telah dipindahkan.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild className="h-12 flex-1">
            <Link href="/">
              <Home className="h-5 w-5" /> Laman Utama
            </Link>
          </Button>
          <Button type="button" variant="ghost" onClick={() => router.back()} className="h-12 flex-1 text-muted-foreground">
            <ArrowLeft className="h-5 w-5" /> Kembali
          </Button>
        </div>
      </div>
    </div>
  );
}
