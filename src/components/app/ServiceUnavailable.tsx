import Link from "next/link";
import { PRIMARY } from "@/components/organiser/ui";
import { FullMessage } from "./FullMessage";

export function ServiceUnavailable({
  title = "This page can’t be loaded right now",
  detail = "The badge service is temporarily unreachable. Please try again in a moment.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <FullMessage title={title} text={detail}>
      <Link href="/app" className={PRIMARY}>Go to the start page</Link>
    </FullMessage>
  );
}
