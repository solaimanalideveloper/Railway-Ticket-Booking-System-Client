import type { Metadata } from "next";
import "./globals.css";
import { Inter } from "next/font/google";
import { Hind_Siliguri } from "next/font/google";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali"],
  weight: ["400", "700"],
  variable: "--font-bangla",
  preload: false,
});

export const metadata: Metadata = {
  title: "RailwayX",
  description: "RailwayX web application",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("font-sans", inter.variable)}>
      <body className={hindSiliguri.variable}>{children}</body>
    </html>
  );
}
