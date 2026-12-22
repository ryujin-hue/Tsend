import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/pwa-register";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tsend — Telegram Image Sender",
  description:
    "Send images and albums to your Telegram groups and channels directly from your browser with your own bot token. No login required.",
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/brand/tsend-favicon.svg", type: "image/svg+xml", sizes: "any" }],
    apple: [{ url: "/brand/tsend-app-icon.svg", type: "image/svg+xml", sizes: "any" }],
  },
};

export const viewport: Viewport = { themeColor: "#0284C7" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ms" className={`${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans">
        <Toaster richColors position="top-right" closeButton />
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
