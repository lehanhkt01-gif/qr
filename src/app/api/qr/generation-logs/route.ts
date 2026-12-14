import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { QrGenerationSource } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const logItemSchema = z.object({
  source: z.enum(["STATIC", "DYNAMIC", "BATCH"]).default("STATIC"),
  category: z.string().trim().min(1).max(32).default("URL"),
  title: z.string().trim().max(160).nullable().optional(),
  payload: z.string().trim().min(1).max(4000),
  format: z.string().trim().min(1).max(20).default("png"),
});

const requestSchema = z.union([
  z.object({
    items: z.array(logItemSchema).min(1).max(100),
  }),
  logItemSchema,
]);

function extractClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp ? realIp.slice(0, 64) : null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu nhật ký tạo mã không hợp lệ." },
        { status: 400 }
      );
    }

    const user = await getSessionUser();
    const ipAddress = extractClientIp(req);
    const userAgent = req.headers.get("user-agent")?.slice(0, 500) ?? null;

    const rawItems =
      "items" in parsed.data ? parsed.data.items : [parsed.data];

    await prisma.qrGenerationLog.createMany({
      data: rawItems.map((item) => ({
        source: item.source as QrGenerationSource,
        category: item.category.toUpperCase(),
        title: item.title ?? null,
        payload: item.payload,
        format: item.format.toLowerCase(),
        userId: user?.id ?? null,
        ipAddress,
        userAgent,
      })),
    });

    return NextResponse.json({ ok: true, count: rawItems.length }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Không thể ghi nhận nhật ký tạo mã." },
      { status: 500 }
    );
  }
}
