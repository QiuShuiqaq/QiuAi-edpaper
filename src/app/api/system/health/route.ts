import { NextResponse } from "next/server";
import { getSystemHealthReport } from "@/services/system-health";

export const runtime = "nodejs";

export async function GET() {
  const report = await getSystemHealthReport();
  const statusCode =
    report.status === "ready"
      ? 200
      : report.status === "degraded"
        ? 200
        : 503;

  return NextResponse.json(report, { status: statusCode });
}
