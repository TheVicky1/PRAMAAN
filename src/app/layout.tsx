import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PRAMAAN — Voice-First Dual-Script ID Cards",
  description:
    "ID cards and badges you create by talking in your own Indian language, with dual-script rendering and QR verification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
