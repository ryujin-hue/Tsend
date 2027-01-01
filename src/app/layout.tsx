import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/pwa-register";
import SplashScreenGuard from "@/components/splash-screen-guard";
import { ThemeProvider } from "@/components/theme-provider";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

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

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1117" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ms"
      suppressHydrationWarning
      className={`${jakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Toaster richColors position="top-right" closeButton />
          <SplashScreenGuard />
          <PwaRegister />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
