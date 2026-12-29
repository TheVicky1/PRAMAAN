import type { Metadata } from "next";
import { Frame } from "@/components/participate/Frame";

export const metadata: Metadata = {
  title: "Get your badge | PRAMAAN",
  // Event links are shared by the organiser, not found by searching.
  robots: { index: false },
};

export default function ParticipateLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <Frame back={false}>{children}</Frame>;
}
