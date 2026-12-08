import { NextRequest, NextResponse } from "next/server";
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
  const folder = await prisma.qrFolder.findUnique({ where: { id } });
  if (!folder) {
    return NextResponse.json({ error: "Không tìm thấy thư mục." }, { status: 404 });
  }
  if (user.role !== UserRole.ADMIN && folder.userId !== user.id) {
    return NextResponse.json({ error: "Không có quyền xóa." }, { status: 403 });
  }

  await prisma.qrFolder.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

