import type { Metadata } from "next";
import { SubmitFlow } from "@/components/agnipariksha/submit/SubmitFlow";
import { Frame } from "@/components/participate/Frame";

export const metadata: Metadata = {
  title: "Add your name | Agnipariksha",
  description: "Write and say the names in your life, and find out if AI gets them right.",
};

export default function SubmitPage() {
  return (
    <Frame>
      <div className="mx-auto max-w-2xl"><SubmitFlow /></div>
    </Frame>
  );
}
