import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Prisma, QrCategory, QrGenerationSource, QrType, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  generateRandomSlug,
  validateSafeHttpUrl,
  validateSlug,
} from "@/lib/security";
import { qrStyleSchema } from "@/lib/qr-types";

const createQrSchema = z.object({
  title: z.string().trim().min(1, "Vui lòng nhập tiêu đề").max(120),
  slug: z.string().trim().optional(),
  targetUrl: z.string().trim().min(1, "Vui lòng nhập đường dẫn đích"),
  category: z.enum(["URL", "WIFI", "VCARD", "TEXT", "GEO"]).default("URL"),
  folderId: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  maxScans: z.number().int().positive().max(10_000_000).nullable().optional(),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{4,12}$/, "Mã PIN phải gồm 4–12 chữ số")
    .nullable()
    .optional(),
  styleConfig: qrStyleSchema.optional(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const folderId = searchParams.get("folderId")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";

  const where: Prisma.QrCodeWhereInput = {};
  if (user.role !== UserRole.ADMIN) {
    where.createdById = user.id;
  }
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { targetUrl: { contains: q, mode: "insensitive" } },
    ];
  }
  if (folderId) {
    where.folderId = folderId === "uncategorized" ? null : folderId;
  }
  if (status === "active") where.isActive = true;
  if (status === "inactive") where.isActive = false;

  const items = await prisma.qrCode.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      folder: { select: { id: true, name: true, color: true } },
      createdBy: { select: { id: true, fullName: true, username: true } },
    },
  });

  // Ẩn pinCodeHash khỏi response, chỉ trả về hasPin boolean
  const sanitized = items.map(({ pinCodeHash, ...rest }) => ({
    ...rest,
    hasPin: Boolean(pinCodeHash),
  }));

  return NextResponse.json({ items: sanitized });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createQrSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const urlCheck = validateSafeHttpUrl(data.targetUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      return NextResponse.json({ error: urlCheck.error }, { status: 400 });
    }

    let finalSlug = "";
    if (data.slug && data.slug.length > 0) {
      const slugCheck = validateSlug(data.slug);
      if (!slugCheck.valid || !slugCheck.normalized) {
        return NextResponse.json({ error: slugCheck.error }, { status: 400 });
      }
      const exists = await prisma.qrCode.findUnique({
        where: { slug: slugCheck.normalized },
        select: { id: true },
      });
      if (exists) {
        return NextResponse.json(
          { error: `Mã rút gọn "${slugCheck.normalized}" đã tồn tại.` },
          { status: 409 }
        );
      }
      finalSlug = slugCheck.normalized;
    } else {
      // Sinh ngẫu nhiên và đảm bảo không trùng
      for (let i = 0; i < 5; i++) {
        const candidate = generateRandomSlug(6);
        const exists = await prisma.qrCode.findUnique({
          where: { slug: candidate },
          select: { id: true },
        });
        if (!exists) {
          finalSlug = candidate;
          break;
        }
      }
      if (!finalSlug) {
        return NextResponse.json(
          { error: "Không thể sinh mã rút gọn, vui lòng thử lại." },
          { status: 500 }
        );
      }
    }

    // Kiểm tra folderId hợp lệ nếu được cung cấp (chống IDOR gán nhầm folder người khác)
    let validFolderId: string | null = null;
    if (data.folderId) {
      const folder = await prisma.qrFolder.findUnique({
        where: { id: data.folderId },
        select: { id: true, userId: true },
      });
      if (!folder || (user.role !== UserRole.ADMIN && folder.userId !== user.id)) {
        return NextResponse.json(
          { error: "Thư mục không tồn tại hoặc không có quyền truy cập." },
          { status: 403 }
        );
      }
      validFolderId = folder.id;
    }

    let parsedExpiresAt: Date | null = null;
    if (data.expiresAt) {
      const dt = new Date(data.expiresAt);
      if (Number.isNaN(dt.getTime())) {
        return NextResponse.json(
          { error: "Ngày hết hạn không hợp lệ." },
          { status: 400 }
        );
      }
      parsedExpiresAt = dt;
    }

    const pinCodeHash = data.pinCode
      ? await bcrypt.hash(data.pinCode, 10)
      : null;

    const styleConfig = qrStyleSchema.parse(data.styleConfig ?? {});

    const created = await prisma.qrCode.create({
      data: {
        title: data.title,
        slug: finalSlug,
        type: QrType.DYNAMIC,
        category: data.category as QrCategory,
        targetUrl: urlCheck.normalized,
        styleConfig: styleConfig as unknown as Prisma.InputJsonValue,
        isActive: true,
        expiresAt: parsedExpiresAt,
        maxScans: data.maxScans ?? null,
        pinCodeHash,
        folderId: validFolderId,
        createdById: user.id,
      },
      include: {
        folder: { select: { id: true, name: true, color: true } },
      },
    });

    const forwarded = req.headers.get("x-forwarded-for");
    const ipAddress =
      (forwarded ? forwarded.split(",")[0]?.trim() : null) ||
      req.headers.get("x-real-ip")?.trim() ||
      null;

    await prisma.qrGenerationLog
      .create({
        data: {
          source: QrGenerationSource.DYNAMIC,
          category: data.category,
          title: created.title,
          payload: urlCheck.normalized,
          format: "dynamic",
          userId: user.id,
          qrCodeId: created.id,
          ipAddress: ipAddress ? ipAddress.slice(0, 64) : null,
          userAgent: req.headers.get("user-agent")?.slice(0, 500) ?? null,
        },
      })
      .catch(() => {});

    const { pinCodeHash: _hidden, ...safeCreated } = created;
    return NextResponse.json(
      { item: { ...safeCreated, hasPin: Boolean(_hidden) } },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Không thể tạo mã QR động." },
      { status: 500 }
    );
  }
}

