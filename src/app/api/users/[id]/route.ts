import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const updateUserSchema = z.object({
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
  fullName: z.string().trim().min(2).max(80).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền này." }, { status: 403 });
  }

  const { id } = await params;
  if (id === user.id) {
    const bodyCheck = await req.clone().json().catch(() => ({}));
    if (bodyCheck.isActive === false) {
      return NextResponse.json(
        { error: "Không thể tự khóa tài khoản đang đăng nhập." },
        { status: 400 }
      );
    }
  }

  try {
    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const updateData: {
      isActive?: boolean;
      passwordHash?: string;
      fullName?: string;
    } = {};

    if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
    if (parsed.data.fullName !== undefined) updateData.fullName = parsed.data.fullName;
    if (parsed.data.password) {
      updateData.passwordHash = await bcrypt.hash(parsed.data.password, 12);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ item: updated });
  } catch {
    return NextResponse.json(
      { error: "Không thể cập nhật tài khoản." },
      { status: 500 }
    );
  }
}

