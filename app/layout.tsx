import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { getConfig } from "@/infrastructure/config/env";
import "./globals.css";

/*
 * Fonts are downloaded at build time and served from this origin by
 * next/font. The browser never contacts Google Fonts at runtime.
 */
const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getConfig().appUrl),
  title: "Temara: Kamu Bisa Mulai dengan Bercerita",
  description:
    "Edukasi kesehatan mental dan percakapan dukungan awal dengan AI secara anonim. Gratis, tanpa akun.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${figtree.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a href="#main-content" className="skip-link">
          Lewati ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
