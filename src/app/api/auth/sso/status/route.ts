import { NextResponse } from "next/server";
import { getSsoConfig } from "@/lib/sso";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = getSsoConfig();
  return NextResponse.json({
    enabled: cfg.enabled,
    providerName: cfg.providerName,
  });
}
