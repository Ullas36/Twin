import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Twin: a body double for getting started", description: "One tiny first step, a quiet companion, and a recap so tomorrow starts easy." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#F4EFE6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
