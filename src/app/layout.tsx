import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

const metadataBase = new URL(
  configuredSiteUrl ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000"),
);

export const metadata: Metadata = {
  metadataBase,
  title: "ShipScope — Release readiness, made defensible",
  description:
    "Turn scattered release signals into an explainable go/no-go decision, test safeguards, and export an auditable decision brief.",
  applicationName: "ShipScope",
  authors: [{ name: "Kalyanam Dewri" }],
  creator: "Kalyanam Dewri",
  keywords: [
    "release readiness",
    "engineering operations",
    "risk management",
    "deployment decisions",
  ],
  openGraph: {
    title: "ShipScope — Know when it’s safe to ship",
    description:
      "An explainable release-readiness console for engineering teams.",
    type: "website",
    siteName: "ShipScope",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "ShipScope turns release risk 68 into a guarded score of 28",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ShipScope — Know when it’s safe to ship",
    description:
      "An explainable release-readiness console for engineering teams.",
    images: ["/og.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
