import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quay đi sẽ có bất ngờ",
  description: "Quay đi sẽ có bất ngờ",
  openGraph: { title: "Quay đi sẽ có bất ngờ", description: "Quay đi sẽ có bất ngờ", type: "website" },
  twitter: { card: "summary", title: "Quay đi sẽ có bất ngờ", description: "Quay đi sẽ có bất ngờ" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6dfa6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Be+Vietnam+Pro:wght@400;600;800&family=Noto+Serif+SC:wght@900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
