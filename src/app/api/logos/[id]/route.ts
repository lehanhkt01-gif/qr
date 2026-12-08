import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { id } = await params;
  const logo = await prisma.systemLogo.findUnique({ where: { id } });
  if (!logo) {
    return NextResponse.json({ error: "Không tìm thấy logo." }, { status: 404 });
  }
  if (user.role !== UserRole.ADMIN && logo.createdById !== user.id) {
    return NextResponse.json({ error: "Không có quyền xóa logo." }, { status: 403 });
  }

  await prisma.systemLogo.delete({ where: { id } });

  if (logo.filePath.startsWith("/uploads/logos/")) {
    const filename = path.basename(logo.filePath);
    const fullPath = path.join(process.cwd(), "public", "uploads", "logos", filename);
    await unlink(fullPath).catch(() => {});
  }

  return NextResponse.json({ success: true });
}

