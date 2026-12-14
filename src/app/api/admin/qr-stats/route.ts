import { NextRequest, NextResponse } from "next/server";
import { Prisma, QrGenerationSource, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== UserRole.ADMIN) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền xem thống kê toàn hệ thống." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const sourceParam = searchParams.get("source")?.trim() || "ALL";
  const userIdParam = searchParams.get("userId")?.trim() || "";
  const daysParam = searchParams.get("days")?.trim() || "30";
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(searchParams.get("pageSize") || "25") || 25)
  );

  const daysNum =
    daysParam === "7"
      ? 7
      : daysParam === "90"
        ? 90
        : daysParam === "all"
          ? null
          : 30;

  const startDate = daysNum
    ? new Date(Date.now() - (daysNum - 1) * 24 * 60 * 60 * 1000)
    : null;
  if (startDate) {
    startDate.setHours(0, 0, 0, 0);
  }

  const where: Prisma.QrGenerationLogWhereInput = {};
  if (startDate) {
    where.createdAt = { gte: startDate };
  }
  if (
    sourceParam === "STATIC" ||
    sourceParam === "DYNAMIC" ||
    sourceParam === "BATCH"
  ) {
    where.source = sourceParam as QrGenerationSource;
  }
  if (userIdParam === "ANONYMOUS") {
    where.userId = null;
  } else if (userIdParam) {
    where.userId = userIdParam;
  }
  if (q) {
    where.OR = [
      { payload: { contains: q, mode: "insensitive" } },
      { title: { contains: q, mode: "insensitive" } },
      { user: { fullName: { contains: q, mode: "insensitive" } } },
      { user: { username: { contains: q, mode: "insensitive" } } },
    ];
  }

  // Biểu đồ theo ngày (mặc định 30 ngày nếu chọn all)
  const chartDays = daysNum ?? 30;
  const chartStart = new Date(Date.now() - (chartDays - 1) * 24 * 60 * 60 * 1000);
  chartStart.setHours(0, 0, 0, 0);

  const [
    totalGenerations,
    groupedBySource,
    periodTotal,
    qrAggregate,
    chartLogs,
    userGroups,
    totalLogs,
    logs,
  ] = await Promise.all([
    prisma.qrGenerationLog.count(),
    prisma.qrGenerationLog.groupBy({
      by: ["source"],
      _count: { _all: true },
    }),
    prisma.qrGenerationLog.count({
      where: startDate ? { createdAt: { gte: startDate } } : undefined,
    }),
    prisma.qrCode.aggregate({
      _count: { _all: true },
      _sum: { scanCount: true },
    }),
    prisma.qrGenerationLog.findMany({
      where: { createdAt: { gte: chartStart } },
      select: { createdAt: true, source: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.qrGenerationLog.groupBy({
      by: ["userId"],
      where: startDate ? { createdAt: { gte: startDate } } : undefined,
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    prisma.qrGenerationLog.count({ where }),
    prisma.qrGenerationLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: {
          select: { id: true, fullName: true, username: true, role: true },
        },
      },
    }),
  ]);

  const sourceMap = new Map<QrGenerationSource, number>();
  for (const row of groupedBySource) {
    sourceMap.set(row.source, row._count._all);
  }

  // Tạo chuỗi ngày liên tục cho biểu đồ
  const dailyMap = new Map<
    string,
    {
      date: string;
      total: number;
      staticCount: number;
      dynamicCount: number;
      batchCount: number;
    }
  >();
  for (let i = 0; i < chartDays; i++) {
    const d = new Date(chartStart.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, {
      date: key,
      total: 0,
      staticCount: 0,
      dynamicCount: 0,
      batchCount: 0,
    });
  }
  for (const item of chartLogs) {
    const key = item.createdAt.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (!bucket) continue;
    bucket.total += 1;
    if (item.source === QrGenerationSource.STATIC) bucket.staticCount += 1;
    else if (item.source === QrGenerationSource.DYNAMIC) bucket.dynamicCount += 1;
    else if (item.source === QrGenerationSource.BATCH) bucket.batchCount += 1;
  }

  // Lấy thông tin User cho bảng xếp hạng người tạo
  const userIds = userGroups
    .map((g) => g.userId)
    .filter((id): id is string => Boolean(id));
  const users =
    userIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, fullName: true, username: true, role: true },
        })
      : [];
  const userLookup = new Map(users.map((u) => [u.id, u]));

  const byUser = userGroups
    .map((g) => {
      const u = g.userId ? userLookup.get(g.userId) : null;
      return {
        userId: g.userId,
        fullName: u ? u.fullName : "Khách vãng lai (Công khai)",
        username: u ? u.username : "anonymous",
        role: u ? u.role : "GUEST",
        count: g._count._all,
        latestAt: g._max.createdAt?.toISOString() || null,
      };
    })
    .sort((a, b) => b.count - a.count);

  return NextResponse.json({
    summary: {
      totalGenerations,
      staticCount: sourceMap.get(QrGenerationSource.STATIC) ?? 0,
      dynamicCount: sourceMap.get(QrGenerationSource.DYNAMIC) ?? 0,
      batchCount: sourceMap.get(QrGenerationSource.BATCH) ?? 0,
      periodTotal,
      totalDynamicQrCodes: qrAggregate._count._all,
      totalScans: qrAggregate._sum.scanCount ?? 0,
      uniqueCreators: userGroups.length,
    },
    daily: Array.from(dailyMap.values()),
    byUser,
    logs: logs.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    })),
    pagination: {
      page,
      pageSize,
      totalLogs,
      totalPages: Math.max(1, Math.ceil(totalLogs / pageSize)),
    },
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== UserRole.ADMIN) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền xóa nhật ký." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã nhật ký." }, { status: 400 });
  }

  await prisma.qrGenerationLog.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
