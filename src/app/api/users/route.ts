import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Tên đăng nhập hoặc email tối thiểu 3 ký tự")
    .max(120)
    .regex(/^[a-zA-Z0-9._@-]+$/, "Tên đăng nhập chỉ gồm chữ, số, ., _, -, @"),
  fullName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(80),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(128),
  role: z.enum(["ADMIN", "EDITOR"]).default("EDITOR"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      username: true,
      fullName: true,
      role: true,
      isActive: true,
      createdAt: true,
      _count: { select: { qrCodes: true } },
    },
  });

  return NextResponse.json({ items: users });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Chỉ Admin mới được tạo tài khoản." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const exists = await prisma.user.findUnique({
      where: { username: parsed.data.username },
      select: { id: true },
    });
    if (exists) {
      return NextResponse.json(
        { error: "Tên đăng nhập đã tồn tại." },
        { status: 409 }
      );
    }

    const isEmail = parsed.data.username.includes("@");
    const normalizedEmail = isEmail ? parsed.data.username.toLowerCase() : null;

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const created = await prisma.user.create({
      data: {
        username: isEmail ? normalizedEmail! : parsed.data.username,
        email: normalizedEmail,
        fullName: parsed.data.fullName,
        passwordHash,
        role: parsed.data.role as UserRole,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Không thể tạo tài khoản." },
      { status: 500 }
    );
  }
}

