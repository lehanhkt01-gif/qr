import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const folderSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên thư mục").max(60),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Mã màu không hợp lệ")
    .default("#0F766E"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const where = user.role === UserRole.ADMIN ? {} : { userId: user.id };
  const items = await prisma.qrFolder.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { qrCodes: true } },
    },
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = folderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const item = await prisma.qrFolder.create({
      data: {
        name: parsed.data.name,
        color: parsed.data.color,
        userId: user.id,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Không thể tạo thư mục." },
      { status: 500 }
    );
  }
}

