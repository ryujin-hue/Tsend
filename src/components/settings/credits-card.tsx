"use client";

import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const CREDIT_LINKS = [
  { label: "Repositori utama", text: "ryujin-hue/Tsend", href: "https://github.com/ryujin-hue/Tsend" },
  { label: "Rujukan asal", text: "Kenza2233/MSDT", href: "https://github.com/Kenza2233/MSDT" },
  { label: "Projek berkaitan", text: "ryujin-hue/TLSEND", href: "https://github.com/ryujin-hue/TLSEND" },
  { label: "Tulisan tangan", text: "akzhy/Vara", href: "https://github.com/akzhy/Vara" },
] as const;

export function CreditsCard() {
  return (
    <section className="surface-card space-y-4 p-5">
      <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p
            aria-label="Tsend"
            className="font-sans text-xl font-extrabold leading-none tracking-tight text-foreground"
          >
            T<span className="text-primary">send</span>
          </p>
          <p className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Kredit &amp; Sumber
          </p>
        </div>
        <a
          href="https://github.com/ryujin-hue/Tsend/blob/main/LICENSE"
          target="_blank"
          rel="noreferrer"
          className="shrink-0"
        >
          <Badge
            variant="outline"
            className="font-mono text-[10.5px] transition-colors hover:border-primary/40 hover:text-primary"
          >
            MIT License
          </Badge>
        </a>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Dibina oleh <strong className="text-foreground">ryujin-hue</strong> di bawah{" "}
        <a
          href="https://github.com/ryujin-hue/Tsend/blob/main/LICENSE"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary hover:underline"
        >
          Lesen MIT
        </a>
        . Dihoskan sedia untuk Cloudflare Pages &amp; Android APK tanpa authentication.
      </p>

      <ul className="space-y-1.5 text-xs">
        {CREDIT_LINKS.map((item) => (
          <li
            key={item.href}
            className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/30 px-2.5 py-1.5"
          >
            <span className="text-muted-foreground">{item.label}</span>
            <a
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-primary hover:underline"
            >
              {item.text}
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </li>
        ))}
      </ul>

      <p className="text-[11px] text-muted-foreground">Copyright © 2026–2027 ryujin-hue</p>
    </section>
  );
}
