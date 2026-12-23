import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "BuildFitAI — Spatial Home Design Studio in 2D & 3D",
  description:
    "Design Indian homes in real 2D CAD, see live 3D sync, edit by Hinglish chat or voice, estimate simple BOQ costs, and export PNG/PDF plans — free in your browser.",
  openGraph: {
    title: "BuildFitAI — Plan in 2D. Experience in 3D.",
    description:
      "Modern spatial home planning studio for Indian plots: editable 2D/3D sync, multi-storey presets, Hinglish chat + voice, plan tracing, and BOQ export.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#070A0F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jakarta.variable} ${jetbrainsMono.variable} scroll-smooth dark`}
    >
      <body className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent-bright)]">
        {children}
      </body>
    </html>
  );
}
