import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseUserAgent } from "@/lib/user-agent";
import { validateSafeHttpUrl } from "@/lib/security";

const pinSchema = z.object({
  pinCode: z.string().trim().min(1, "Vui lòng nhập mã PIN").max(20),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const normalizedSlug = slug.trim().toLowerCase();

  try {
    const body = await req.json();
    const parsed = pinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Mã PIN không hợp lệ." },
        { status: 400 }
      );
    }

    const qr = await prisma.qrCode.findUnique({
      where: { slug: normalizedSlug },
    });

    if (!qr || !qr.isActive) {
      return NextResponse.json(
        { error: "Mã QR không tồn tại hoặc đã tạm dừng." },
        { status: 404 }
      );
    }

    if (qr.expiresAt && qr.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Mã QR đã hết hạn sử dụng." },
        { status: 410 }
      );
    }

    if (qr.maxScans !== null && qr.scanCount >= qr.maxScans) {
      return NextResponse.json(
        { error: "Mã QR đã đạt giới hạn lượt quét." },
        { status: 429 }
      );
    }

    if (!qr.pinCodeHash) {
      return NextResponse.json(
        { error: "Mã QR này không yêu cầu mã PIN." },
        { status: 400 }
      );
    }

    const isMatch = await bcrypt.compare(parsed.data.pinCode, qr.pinCodeHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Mã PIN không chính xác. Vui lòng thử lại." },
        { status: 401 }
      );
    }

    const urlCheck = validateSafeHttpUrl(qr.targetUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      return NextResponse.json(
        { error: "Đường dẫn đích không hợp lệ." },
        { status: 400 }
      );
    }

    const ua = parseUserAgent(req.headers.get("user-agent"));
    const referer = req.headers.get("referer")?.slice(0, 500) || null;

    await prisma.$transaction([
      prisma.qrCode.update({
        where: { id: qr.id },
        data: { scanCount: { increment: 1 } },
      }),
      prisma.qrScanLog.create({
        data: {
          qrCodeId: qr.id,
          deviceType: ua.deviceType,
          osName: ua.osName,
          browserName: ua.browserName,
          referer,
        },
      }),
    ]);

    return NextResponse.json({ targetUrl: urlCheck.normalized });
  } catch {
    return NextResponse.json(
      { error: "Lỗi hệ thống khi xác thực mã PIN." },
      { status: 500 }
    );
  }
}

