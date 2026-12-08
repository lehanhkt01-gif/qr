import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== UserRole.ADMIN) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền dọn dẹp nhật ký quét." },
      { status: 403 }
    );
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 180);

  const result = await prisma.qrScanLog.deleteMany({
    where: {
      scannedAt: { lt: cutoff },
    },
  });

  return NextResponse.json({
    deletedCount: result.count,
    cutoffDate: cutoff.toISOString(),
  });
}

