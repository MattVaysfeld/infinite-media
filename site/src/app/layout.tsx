import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const description = "Tell it what you're after and get five shows, movies, games or books that fit, with a reason for each.";

export const metadata: Metadata = {
  title: "Infinite Media",
  description,
  openGraph: { type: "website", siteName: "Infinite Media", title: "Infinite Media", description },
};
export const viewport: Viewport = { themeColor: "#071d26", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
