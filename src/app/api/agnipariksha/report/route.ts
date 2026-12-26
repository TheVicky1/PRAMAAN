import { NextResponse } from "next/server";
import { buildReport, reportMarkdown } from "@/lib/agnipariksha/report";
import { loadStats } from "@/lib/agnipariksha/stats";

export const dynamic = "force-dynamic";

/** Public. Built from the same consent-filtered data as the scoreboard. */
export async function GET(request: Request): Promise<Response> {
  const format = new URL(request.url).searchParams.get("format") ?? "md";
  if (format !== "md" && format !== "json") {
    return NextResponse.json(
      { error: "Choose format=md or format=json.", code: "INVALID_FORMAT" },
      { status: 400 }
    );
  }
  try {
    const report = buildReport(await loadStats(), new Date());
    const body = format === "json" ? JSON.stringify(report, null, 2) : reportMarkdown(report);
    return new Response(body, {
      headers: {
        "content-type": `${format === "json" ? "application/json" : "text/markdown"}; charset=utf-8`,
        "content-disposition": `attachment; filename="agnipariksha-sarvam-feedback.${format}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    console.error("Agnipariksha report failed:", error);
    return NextResponse.json(
      { error: "The report cannot be made right now.", code: "REPORT_UNAVAILABLE" },
      { status: 503 }
    );
  }
}
