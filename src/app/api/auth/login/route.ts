import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, signSessionToken } from "@/lib/auth";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Vui lòng nhập tên đăng nhập hoặc email").max(120),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu đăng nhập không hợp lệ." },
        { status: 400 }
      );
    }

    const identifier = parsed.data.username;
    const normalizedEmail = identifier.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: normalizedEmail },
        ],
      },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: "Tên đăng nhập/email hoặc mật khẩu không đúng." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Tài khoản đã bị khóa. Vui lòng liên hệ Quản trị viên." },
        { status: 403 }
      );
    }

    const passwordMatch = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!passwordMatch) {
      return NextResponse.json(
        { error: "Tên đăng nhập/email hoặc mật khẩu không đúng." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });

    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi hệ thống khi đăng nhập." },
      { status: 500 }
    );
  }
}
