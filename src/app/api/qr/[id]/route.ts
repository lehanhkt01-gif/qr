import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { validateSafeHttpUrl } from "@/lib/security";
import { qrStyleSchema } from "@/lib/qr-types";

const updateQrSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  targetUrl: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
  expiresAt: z.string().nullable().optional(),
  maxScans: z.number().int().positive().max(10_000_000).nullable().optional(),
  folderId: z.string().nullable().optional(),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{4,12}$/, "Mã PIN phải gồm 4–12 chữ số")
    .nullable()
    .optional(),
  clearPin: z.boolean().optional(),
  styleConfig: qrStyleSchema.optional(),
});

async function getAuthorizedQr(id: string, userId: string, role: UserRole) {
  const qr = await prisma.qrCode.findUnique({
    where: { id },
    include: { folder: { select: { id: true, name: true, color: true } } },
  });
  if (!qr) return { status: 404 as const, qr: null };
  if (role !== UserRole.ADMIN && qr.createdById !== userId) {
    return { status: 403 as const, qr: null };
  }
  return { status: 200 as const, qr };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { id } = await params;
  const authResult = await getAuthorizedQr(id, user.id, user.role);
  if (authResult.status === 404) {
    return NextResponse.json({ error: "Không tìm thấy mã QR." }, { status: 404 });
  }
  if (authResult.status === 403 || !authResult.qr) {
    return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const daysParam = Number(searchParams.get("days") || "7");
  const days = daysParam === 30 ? 30 : 7;

  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);
  startDate.setDate(startDate.getDate() - (days - 1));

  const logs = await prisma.qrScanLog.findMany({
    where: {
      qrCodeId: id,
      scannedAt: { gte: startDate },
    },
    select: {
      scannedAt: true,
      deviceType: true,
      osName: true,
      browserName: true,
    },
    orderBy: { scannedAt: "asc" },
  });

  // Gom nhóm theo ngày (YYYY-MM-DD)
  const dailyMap = new Map<string, number>();
  for (let i = 0; i < days; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, 0);
  }

  const osMap = new Map<string, number>();
  const browserMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();

  for (const log of logs) {
    const dayKey = log.scannedAt.toISOString().slice(0, 10);
    if (dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + 1);
    }
    osMap.set(log.osName, (osMap.get(log.osName) || 0) + 1);
    browserMap.set(log.browserName, (browserMap.get(log.browserName) || 0) + 1);
    deviceMap.set(log.deviceType, (deviceMap.get(log.deviceType) || 0) + 1);
  }

  const { pinCodeHash, ...safeQr } = authResult.qr;

  return NextResponse.json({
    item: { ...safeQr, hasPin: Boolean(pinCodeHash) },
    analytics: {
      days,
      totalInPeriod: logs.length,
      daily: Array.from(dailyMap.entries()).map(([date, count]) => ({
        date,
        count,
      })),
      byOs: Array.from(osMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      byBrowser: Array.from(browserMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      byDevice: Array.from(deviceMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
    },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { id } = await params;
  const authResult = await getAuthorizedQr(id, user.id, user.role);
  if (authResult.status === 404) {
    return NextResponse.json({ error: "Không tìm thấy mã QR." }, { status: 404 });
  }
  if (authResult.status === 403 || !authResult.qr) {
    return NextResponse.json({ error: "Không có quyền chỉnh sửa." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = updateQrSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu cập nhật không hợp lệ." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updateData: Prisma.QrCodeUpdateInput = {};

    if (data.title !== undefined) updateData.title = data.title;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.maxScans !== undefined) updateData.maxScans = data.maxScans;

    if (data.targetUrl !== undefined) {
      const urlCheck = validateSafeHttpUrl(data.targetUrl);
      if (!urlCheck.valid || !urlCheck.normalized) {
        return NextResponse.json({ error: urlCheck.error }, { status: 400 });
      }
      updateData.targetUrl = urlCheck.normalized;
    }

    if (data.expiresAt !== undefined) {
      if (data.expiresAt === null || data.expiresAt === "") {
        updateData.expiresAt = null;
      } else {
        const dt = new Date(data.expiresAt);
        if (Number.isNaN(dt.getTime())) {
          return NextResponse.json({ error: "Ngày hết hạn không hợp lệ." }, { status: 400 });
        }
        updateData.expiresAt = dt;
      }
    }

    if (data.folderId !== undefined) {
      if (data.folderId === null || data.folderId === "") {
        updateData.folder = { disconnect: true };
      } else {
        const folder = await prisma.qrFolder.findUnique({
          where: { id: data.folderId },
          select: { id: true, userId: true },
        });
        if (!folder || (user.role !== UserRole.ADMIN && folder.userId !== user.id)) {
          return NextResponse.json(
            { error: "Thư mục không hợp lệ." },
            { status: 403 }
          );
        }
        updateData.folder = { connect: { id: folder.id } };
      }
    }

    if (data.clearPin) {
      updateData.pinCodeHash = null;
    } else if (data.pinCode) {
      updateData.pinCodeHash = await bcrypt.hash(data.pinCode, 10);
    }

    if (data.styleConfig) {
      updateData.styleConfig = data.styleConfig as unknown as Prisma.InputJsonValue;
    }

    const updated = await prisma.qrCode.update({
      where: { id },
      data: updateData,
      include: { folder: { select: { id: true, name: true, color: true } } },
    });

    const { pinCodeHash: _hidden, ...safeUpdated } = updated;
    return NextResponse.json({
      item: { ...safeUpdated, hasPin: Boolean(_hidden) },
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể cập nhật mã QR." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { id } = await params;
  const authResult = await getAuthorizedQr(id, user.id, user.role);
  if (authResult.status === 404) {
    return NextResponse.json({ error: "Không tìm thấy mã QR." }, { status: 404 });
  }
  if (authResult.status === 403) {
    return NextResponse.json({ error: "Không có quyền xóa." }, { status: 403 });
  }

  await prisma.qrCode.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

