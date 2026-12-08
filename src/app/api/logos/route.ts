import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { validateLogoUpload } from "@/lib/security";

const BUILTIN_LOGOS = [
  {
    id: "builtin-easup",
    name: "Ea Súp Số (Chính thức)",
    filePath: "/logos/easup-so.svg",
    isBuiltin: true,
  },
  {
    id: "builtin-hanhchinh",
    name: "Hành chính công",
    filePath: "/logos/hanh-chinh.svg",
    isBuiltin: true,
  },
  {
    id: "builtin-nongsan",
    name: "Nông sản Ea Súp",
    filePath: "/logos/nong-san.svg",
    isBuiltin: true,
  },
];

export async function GET() {
  try {
    const dbLogos = await prisma.systemLogo.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        filePath: true,
        createdById: true,
        createdAt: true,
      },
    });

    // Tránh trùng lặp filePath nếu seed đã thêm 3 logo mặc định
    const existingPaths = new Set(dbLogos.map((l) => l.filePath));
    const combined = [
      ...dbLogos.map((l) => ({ ...l, isBuiltin: l.filePath.startsWith("/logos/") })),
      ...BUILTIN_LOGOS.filter((b) => !existingPaths.has(b.filePath)),
    ];

    return NextResponse.json({ items: combined });
  } catch {
    return NextResponse.json({ items: BUILTIN_LOGOS });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để tải lên thư viện logo cơ quan." },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const rawName = formData.get("name");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Vui lòng chọn tệp logo (PNG hoặc SVG)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateLogoUpload(buffer, file.type);
    if (!validation.valid || !validation.ext) {
      return NextResponse.json(
        { error: validation.error || "Tệp logo không hợp lệ." },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "logos");
    await mkdir(uploadDir, { recursive: true });

    const filename = `logo-${crypto.randomBytes(8).toString("hex")}.${validation.ext}`;
    const fullPath = path.join(uploadDir, filename);
    await writeFile(fullPath, buffer);

    const displayName =
      typeof rawName === "string" && rawName.trim().length > 0
        ? rawName.trim().slice(0, 60)
        : file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Logo cơ quan";

    const created = await prisma.systemLogo.create({
      data: {
        name: displayName,
        filePath: `/uploads/logos/${filename}`,
        createdById: user.id,
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Không thể tải lên logo." },
      { status: 500 }
    );
  }
}

