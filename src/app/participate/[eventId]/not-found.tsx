import { PageTitle } from "@/components/organiser/ui";

export default function EventNotFound() {
  return (
    <>
      <PageTitle>This link doesn&rsquo;t open an event</PageTitle>
      <p className="mt-3 max-w-[44ch] text-xl leading-snug">It may be cut off or out of date. Ask the organiser to send it again.</p>
    </>
  );
}
