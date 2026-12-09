import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { CodeTheme } from "@/components/code-theme";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = { title: "work" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body>
        <CodeTheme />
        {children}
      </body>
    </html>
  );
}
