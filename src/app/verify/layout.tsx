import type { Metadata } from "next";
import { Frame } from "@/components/participate/Frame";

export const metadata: Metadata = {
  // No name here: chat apps show the title of any link that is pasted.
  title: "Check an ID card | PRAMAAN",
  robots: { index: false },
};

export default function VerifyLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <Frame strip={false}>{children}</Frame>;
}
