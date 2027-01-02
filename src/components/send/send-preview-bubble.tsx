"use client";

import React from "react";
import { Film } from "lucide-react";
import { cn, isVideoMedia } from "@/lib/utils";
import type { ImageItem, WatermarkSettings } from "@/lib/local-store";

function renderSafeCaption(value: string): React.ReactNode {
  if (typeof DOMParser === "undefined") return value;
  const parsed = new DOMParser().parseFromString(value, "text/html");
  let keyCounter = 0;

  const toNode = (node: Node): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof HTMLElement)) return null;
    const key = keyCounter++;
    const children = Array.from(node.childNodes).map(toNode);
    switch (node.tagName) {
      case "B":
      case "STRONG":
        return <strong key={key}>{children}</strong>;
      case "I":
      case "EM":
        return <em key={key}>{children}</em>;
      case "U":
        return <u key={key}>{children}</u>;
      case "S":
        return <s key={key}>{children}</s>;
      case "CODE":
        return (
          <code key={key} className="rounded bg-black/10 px-1 font-mono text-[11px]">
            {children}
          </code>
        );
      case "PRE":
        return (
          <pre key={key} className="overflow-x-auto rounded bg-black/10 p-1.5 font-mono text-[11px]">
            {children}
          </pre>
        );
      case "BR":
        return <br key={key} />;
      case "A": {
        const href = node.getAttribute("href") || "";
        if (!href.startsWith("https://") && !href.startsWith("http://")) {
          return <React.Fragment key={key}>{children}</React.Fragment>;
        }
        return (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="underline">
            {children}
          </a>
        );
      }
      default:
        return <React.Fragment key={key}>{children}</React.Fragment>;
    }
  };

  return Array.from(parsed.body.childNodes).map(toNode);
}

interface SendPreviewBubbleProps {
  orderedImages: ImageItem[];
  albumSize: number;
  caption: string;
  watermarkEnabled: boolean;
  watermarkMode: "text" | "logo";
  watermarkText: string;
  watermarkPosition: WatermarkSettings["position"];
  watermarkOpacity: number;
}

export function SendPreviewBubble({
  orderedImages,
  albumSize,
  caption,
  watermarkEnabled,
  watermarkMode,
  watermarkText,
  watermarkPosition,
  watermarkOpacity,
}: SendPreviewBubbleProps) {
  return (
    <div className="rounded-lg border border-border bg-muted/50 p-3">
      <div className="ml-auto max-w-[94%] rounded-xl rounded-br-sm border border-primary/25 bg-accent p-2.5 text-xs text-foreground">
        {orderedImages.length > 0 && (
          <div className="mb-2 grid grid-cols-2 gap-1">
            {orderedImages.slice(0, albumSize).map((image) => {
              const isVideo = isVideoMedia(image.mimeType, image.fileName);
              return (
                <div key={image.id} className="relative aspect-square overflow-hidden rounded-md bg-muted">
                  {isVideo ? (
                    <>
                      <video
                        src={image.previewUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                      <Film className="absolute inset-0 m-auto h-5 w-5 text-white drop-shadow" />
                    </>
                  ) : (
                    <img
                      src={image.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  )}
                  {watermarkEnabled && !isVideo && (
                    <span
                      className={cn(
                        "pointer-events-none absolute rounded bg-black/55 px-1 py-0.5 font-mono text-[8px] text-white/90",
                        watermarkPosition === "center"
                          ? "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                          : watermarkPosition === "bottom-left"
                          ? "bottom-1 left-1"
                          : "bottom-1 right-1"
                      )}
                      style={{ opacity: watermarkOpacity }}
                    >
                      {watermarkMode === "logo" ? "TS" : watermarkText || "@wm"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="whitespace-pre-wrap break-words">
          {renderSafeCaption(caption || "Pratonton kapsyen akan muncul di sini.")}
        </div>
        <p className="mt-1 text-right font-mono text-[9px] text-muted-foreground">✓✓</p>
      </div>
    </div>
  );
}
