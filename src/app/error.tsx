"use client";

import { useEffect } from "react";
import { AlertCircle, RotateCcw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-foreground">
      <div className="max-w-md space-y-8">
        <div className="flex justify-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10 text-destructive shadow-sm">
            <AlertCircle className="h-10 w-10" />
          </div>
        </div>
        <div className="space-y-2">
          <h2 className="text-3xl font-bold tracking-tight">Berlaku ralat</h2>
          <p className="font-medium leading-relaxed text-muted-foreground">
            Ralat tidak dijangka berlaku. Cuba muat semula halaman ini.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button onClick={reset} className="h-12 flex-1">
            <RotateCcw className="h-4 w-4" /> Cuba Lagi
          </Button>
          <Button asChild variant="outline" className="h-12 flex-1">
            <Link href="/">
              <Home className="h-4 w-4" /> Ke Laman Utama
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
