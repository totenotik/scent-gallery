import { IconHints } from "@/components/IconHints";
import { Suspense } from "react";
import Metrika from "@/components/Metrika";
import type { Metadata } from "next";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "SCENTORY",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <head>
        <link rel="icon" href="/s-light.png" sizes="32x32" media="(prefers-color-scheme: light)" />
        <link rel="icon" href="/s-dark.png" sizes="32x32" media="(prefers-color-scheme: dark)" />
        <link rel="icon" type="image/svg+xml" href="/scentory.svg" sizes="any" />
        <link rel="apple-touch-icon" href="/s-apple.png" sizes="180x180" />
        <link rel="icon" href="/s-android.png" sizes="192x192" media="(display-mode: standalone)" />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <IconHints />
        <Suspense fallback={null}>
          <Metrika />
        </Suspense>
      </body>
    </html>
  );
}
