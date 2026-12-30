import type { Metadata } from "next";
import { Geist, Geist_Mono, Jersey_10, Pixelify_Sans, IBM_Plex_Mono } from "next/font/google";
import { ConsoleAppShell } from "@/components/console/ConsoleAppShell";
import { buildJsonLd, buildRootMetadata } from "@/lib/seo";
import "./globals.css";

const display = Pixelify_Sans({ variable: "--font-display", weight: "400", subsets: ["latin"] });
const terminal = Jersey_10({ variable: "--font-terminal", weight: "400", subsets: ["latin"] });
const legends = IBM_Plex_Mono({ variable: "--font-legends", weight: "500", subsets: ["latin"] });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export function generateMetadata(): Metadata {
  return buildRootMetadata();
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const jsonLd = buildJsonLd();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} ${terminal.variable} ${legends.variable} h-full antialiased`}
    >
      <body className="min-h-full text-zinc-100">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ConsoleAppShell>{children}</ConsoleAppShell>
      </body>
    </html>
  );
}
