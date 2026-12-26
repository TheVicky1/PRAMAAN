import type { Metadata } from "next";
import { Yatra } from "@/components/yatra/Yatra";

export const metadata: Metadata = {
  title: "Naam Yatra | PRAMAAN",
  description: "Send your name across India, one script at a time. See if it comes back the same.",
};

export default function YatraPage() {
  return <Yatra />;
}
