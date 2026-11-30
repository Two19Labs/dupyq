import type { Metadata } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap", axes: ["wdth"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://paperwise.two19labs.in"),
  applicationName: "PaperWise",
  openGraph: { siteName: "PaperWise", type: "website" },
  twitter: { card: "summary_large_image" },
  title: { default: "PaperWise: every DU PYQ, unit-wise", template: "%s | PaperWise" },
  description: "Free Delhi University previous year questions, split by subject, unit and year. Filter, analyse and practise them.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${mono.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
