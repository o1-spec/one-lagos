import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  display: "swap",
  variable: "--font-sign-display",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-editorial-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ),
  title: "One Street, Lagos",
  description:
    "One street. From first light to the last suya. Explore a living low-poly 3D Lagos street corner from day into night.",
  openGraph: {
    title: "One Street, Lagos",
    description:
      "One street. From first light to the last suya. Explore a living low-poly 3D Lagos street corner from day into night.",
    type: "website",
    images: [
      {
        url: "/images/og-one-street-lagos.jpg",
        width: 1200,
        height: 630,
        alt: "One Street, Lagos interactive street scene",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "One Street, Lagos",
    description:
      "One street. From first light to the last suya. Explore a living low-poly 3D Lagos street corner from day into night.",
    images: ["/images/og-one-street-lagos.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#142b29",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${dmSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
