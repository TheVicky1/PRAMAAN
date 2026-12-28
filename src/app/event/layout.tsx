import type { Metadata } from "next";
import { Frame } from "@/components/participate/Frame";

export const metadata: Metadata = { title: "Event | PRAMAAN", robots: { index: false } };

export default function EventLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <Frame>{children}</Frame>;
}
