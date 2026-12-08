import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseUserAgent } from "@/lib/user-agent";
import { validateSafeHttpUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const normalizedSlug = slug.trim().toLowerCase();

  const qr = await prisma.qrCode.findUnique({
    where: { slug: normalizedSlug },
    select: {
      id: true,
      title: true,
      targetUrl: true,
      isActive: true,
      expiresAt: true,
      maxScans: true,
      scanCount: true,
      pinCodeHash: true,
    },
  });

  if (!qr) {
    return NextResponse.redirect(
      new URL("/r-status?reason=not_found", req.url),
      302
    );
  }

  if (!qr.isActive) {
    return NextResponse.redirect(
      new URL("/r-status?reason=inactive", req.url),
      302
    );
  }

  if (qr.expiresAt && qr.expiresAt.getTime() < Date.now()) {
    return NextResponse.redirect(
      new URL("/r-status?reason=expired", req.url),
      302
    );
  }

  if (qr.maxScans !== null && qr.scanCount >= qr.maxScans) {
    return NextResponse.redirect(
      new URL("/r-status?reason=limit_reached", req.url),
      302
    );
  }

  // Nếu có mật khẩu PIN bảo vệ -> chuyển sang trang nhập PIN
  if (qr.pinCodeHash) {
    return NextResponse.redirect(
      new URL(`/r-pin/${encodeURIComponent(normalizedSlug)}`, req.url),
      302
    );
  }

  // Defense-in-depth: kiểm tra lại protocol hợp lệ trước khi chuyển hướng
  const urlCheck = validateSafeHttpUrl(qr.targetUrl);
  if (!urlCheck.valid || !urlCheck.normalized) {
    return NextResponse.redirect(
      new URL("/r-status?reason=invalid_target", req.url),
      302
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

  return NextResponse.redirect(urlCheck.normalized, 302);
}

