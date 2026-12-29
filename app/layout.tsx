import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { site } from "@/lib/site";
import "./globals.css";

const manrope = localFont({
  src: "./fonts/manrope-latin.woff2",
  weight: "400 700",
  variable: "--font-sans",
  display: "swap",
});
const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  weight: "100 900",
  variable: "--font-mono",
  preload: false,
  display: "swap",
});

const isVercel = process.env.VERCEL === "1";

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#d8dfe3",
};

export const metadata: Metadata = {
  title: "Ken Cheng",
  description: site.description,
  metadataBase: new URL(site.url),
  // Both hostnames serve the same pages. Keep the current path on the preferred host.
  alternates: { canonical: "./" },
  icons: {
    icon: [
      { url: "/images/icons/v1/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/images/icons/v1/favicon-48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: [{ url: "/images/icons/v1/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: site.name,
    description: site.description,
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${manrope.variable} ${geistMono.variable}`} style={{ backgroundColor: "#d8dfe3", color: "#2e3c4c", colorScheme: "light" }}>
      <body>
        {children}
        {isVercel ? <Analytics /> : null}
      </body>
    </html>
  );
}
