"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";

interface StatsSummary {
  totalGenerations: number;
  staticCount: number;
  dynamicCount: number;
  batchCount: number;
  periodTotal: number;
  totalDynamicQrCodes: number;
  totalScans: number;
  uniqueCreators: number;
}

interface DailyPoint {
  date: string;
  total: number;
  staticCount: number;
  dynamicCount: number;
  batchCount: number;
}

interface UserBreakdown {
  userId: string | null;
  fullName: string;
  username: string;
  role: string;
  count: number;
  latestAt: string | null;
}

interface GenerationLogItem {
  id: string;
  source: "STATIC" | "DYNAMIC" | "BATCH";
  category: string;
  title: string | null;
  payload: string;
  format: string;
  ipAddress: string | null;
  createdAt: string;
  qrCodeId: string | null;
  user: {
    id: string;
    fullName: string;
    username: string;
    role: string;
  } | null;
}

interface StatsResponse {
  summary: StatsSummary;
  daily: DailyPoint[];
  byUser: UserBreakdown[];
  logs: GenerationLogItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalLogs: number;
    totalPages: number;
  };
}

const SOURCE_LABELS: Record<string, { label: string; badgeClass: string }> = {
  STATIC: {
    label: "QR Tĩnh",
    badgeClass: "bg-slate-100 text-slate-700",
  },
  DYNAMIC: {
    label: "QR Động",
    badgeClass: "bg-teal-50 text-[#0F766E]",
  },
  BATCH: {
    label: "Hàng loạt",
    badgeClass: "bg-amber-50 text-amber-800",
  },
};

function isHttpUrl(val: string): boolean {
  return /^https?:\/\//i.test(val.trim());
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("vi-VN", {
      hour12: false,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function AdminQrStatsPanel() {
  const [days, setDays] = useState<"7" | "30" | "90" | "all">("30");
  const [source, setSource] = useState<"ALL" | "STATIC" | "DYNAMIC" | "BATCH">("ALL");
  const [userFilter, setUserFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      params.set("days", days);
      params.set("source", source);
      params.set("page", String(page));
      params.set("pageSize", "25");
      if (userFilter) params.set("userId", userFilter);
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/admin/qr-stats?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Không thể tải dữ liệu thống kê.");
        return;
      }
      setData(json as StatsResponse);
    } catch {
      setError("Lỗi kết nối máy chủ khi tải thống kê.");
    } finally {
      setLoading(false);
    }
  }, [days, source, userFilter, search, page]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  async function handleCopyPayload(id: string, payload: string) {
    await navigator.clipboard.writeText(payload);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function handleDeleteLog(id: string) {
    if (!confirm("Xóa bản ghi nhật ký tạo mã này?")) return;
    const res = await fetch(`/api/admin/qr-stats?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadStats();
    }
  }

  function handleExportCsv() {
    if (!data || data.logs.length === 0) return;
    const escapeCsv = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = [
      "Thoi gian",
      "Nguon",
      "Loai",
      "Tieu de",
      "Duong link / Noi dung",
      "Dinh dang",
      "Nguoi tao",
      "Tai khoan",
      "IP",
    ].join(",");

    const rows = data.logs.map((log) =>
      [
        escapeCsv(formatDateTime(log.createdAt)),
        escapeCsv(SOURCE_LABELS[log.source]?.label || log.source),
        escapeCsv(log.category),
        escapeCsv(log.title || ""),
        escapeCsv(log.payload),
        escapeCsv(log.format.toUpperCase()),
        escapeCsv(log.user?.fullName || "Khách vãng lai"),
        escapeCsv(log.user ? `@${log.user.username}` : "anonymous"),
        escapeCsv(log.ipAddress || ""),
      ].join(",")
    );

    const blob = new Blob(["\uFEFF" + [header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `thong-ke-tao-qr-trang-${data.pagination.page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const maxDaily = data
    ? Math.max(1, ...data.daily.map((d) => d.total))
    : 1;

  return (
    <div className="space-y-6">
      {/* Thanh tiêu đề & bộ lọc thời gian */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#0F766E]" />
            Thống kê toàn hệ thống & Nhật ký đường link tạo QR
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi tổng số lượt tạo mã QR (Tĩnh, Động, Hàng loạt), người tạo và toàn bộ đường dẫn/nội dung đã tạo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: "7", label: "7 ngày" },
                { id: "30", label: "30 ngày" },
                { id: "90", label: "90 ngày" },
                { id: "all", label: "Tất cả" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setDays(opt.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  days === opt.id
                    ? "bg-[#0F766E] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Thẻ KPI tổng quan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Tổng lượt tạo mã QR</span>
                <QrCode className="w-4 h-4 text-[#0F766E]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {data.summary.totalGenerations.toLocaleString("vi-VN")}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Trong kỳ lọc: <strong className="text-slate-800">{data.summary.periodTotal.toLocaleString("vi-VN")}</strong> lượt
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Phân loại nguồn tạo</span>
                <BarChart3 className="w-4 h-4 text-[#0F766E]" />
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <div>
                  <span className="text-lg font-bold text-slate-900">
                    {data.summary.staticCount.toLocaleString("vi-VN")}
                  </span>
                  <span className="block text-[11px] text-slate-500">Tĩnh</span>
                </div>
                <div>
                  <span className="text-lg font-bold text-[#0F766E]">
                    {data.summary.dynamicCount.toLocaleString("vi-VN")}
                  </span>
                  <span className="block text-[11px] text-slate-500">Động</span>
                </div>
                <div>
                  <span className="text-lg font-bold text-amber-700">
                    {data.summary.batchCount.toLocaleString("vi-VN")}
                  </span>
                  <span className="block text-[11px] text-slate-500">Hàng loạt</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>QR Động & Tổng lượt quét</span>
                <Activity className="w-4 h-4 text-[#0F766E]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {data.summary.totalScans.toLocaleString("vi-VN")}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Trên <strong className="text-slate-800">{data.summary.totalDynamicQrCodes}</strong> mã QR Động đang lưu
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Đối tượng tạo mã (trong kỳ)</span>
                <Users className="w-4 h-4 text-[#0F766E]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {data.summary.uniqueCreators}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Bao gồm cán bộ đăng nhập & khách công khai
              </p>
            </div>
          </div>

          {/* Biểu đồ theo ngày + Thống kê theo người tạo */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Biểu đồ cột */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Biểu đồ lượt tạo mã QR theo ngày ({data.daily.length} ngày)
                </h3>
                <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
                    Động
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
                    Tĩnh
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                    Hàng loạt
                  </span>
                </div>
              </div>

              <div className="flex items-end gap-1.5 h-44 pt-4 border-b border-slate-200 overflow-x-auto">
                {data.daily.map((d) => {
                  const totalH = Math.round((d.total / maxDaily) * 100);
                  const dynH = d.total ? Math.round((d.dynamicCount / d.total) * totalH) : 0;
                  const batH = d.total ? Math.round((d.batchCount / d.total) * totalH) : 0;
                  const staH = Math.max(0, totalH - dynH - batH);

                  return (
                    <div
                      key={d.date}
                      className="flex-1 min-w-[10px] flex flex-col items-center justify-end h-full group relative"
                      title={`${d.date}: ${d.total} lượt (Tĩnh: ${d.staticCount}, Động: ${d.dynamicCount}, Hàng loạt: ${d.batchCount})`}
                    >
                      <div className="w-full max-w-[20px] flex flex-col justify-end h-full">
                        {d.total > 0 ? (
                          <div
                            className="w-full flex flex-col-reverse rounded-t overflow-hidden"
                            style={{ height: `${Math.max(4, totalH)}%` }}
                          >
                            {dynH > 0 && (
                              <div
                                className="w-full bg-[#0F766E]"
                                style={{ height: `${(dynH / Math.max(1, totalH)) * 100}%` }}
                              />
                            )}
                            {staH > 0 && (
                              <div
                                className="w-full bg-slate-500"
                                style={{ height: `${(staH / Math.max(1, totalH)) * 100}%` }}
                              />
                            )}
                            {batH > 0 && (
                              <div
                                className="w-full bg-amber-500"
                                style={{ height: `${(batH / Math.max(1, totalH)) * 100}%` }}
                              />
                            )}
                          </div>
                        ) : (
                          <div className="w-full h-[2px] bg-slate-100 rounded" />
                        )}
                      </div>
                      <span className="mt-1 text-[9px] text-slate-400">
                        {d.date.slice(8)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bảng người tạo mã */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Thống kê theo người tạo
                </h3>
                {userFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserFilter("");
                      setPage(1);
                    }}
                    className="text-xs font-semibold text-[#0F766E] hover:underline"
                  >
                    Bỏ lọc người tạo
                  </button>
                )}
              </div>

              {data.byUser.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Chưa có dữ liệu tạo mã QR trong khoảng thời gian này.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto pr-1">
                  {data.byUser.map((u) => {
                    const key = u.userId ?? "ANONYMOUS";
                    const selected = userFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setUserFilter(selected ? "" : key);
                          setPage(1);
                        }}
                        className={`w-full py-2.5 px-2.5 rounded-lg text-left flex items-center justify-between gap-2 transition-colors ${
                          selected
                            ? "bg-teal-50 text-[#0F766E]"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {u.fullName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            @{u.username} • {u.role}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold shrink-0">
                          {u.count} lượt
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bảng nhật ký đường link / nội dung người dùng đã tạo mã QR */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Nhật ký đường link & nội dung tạo mã QR ({data.pagination.totalLogs})
                </h3>
                <p className="text-xs text-slate-500">
                  Hiển thị chi tiết đường dẫn đích hoặc nội dung người dùng đã nhập khi xuất mã QR.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Tìm link, tiêu đề, người tạo..."
                    className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs w-56 sm:w-64"
                  />
                </div>

                <select
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value as "ALL" | "STATIC" | "DYNAMIC" | "BATCH");
                    setPage(1);
                  }}
                  aria-label="Lọc theo nguồn tạo QR"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-medium"
                >
                  <option value="ALL">Tất cả nguồn</option>
                  <option value="STATIC">QR Tĩnh</option>
                  <option value="DYNAMIC">QR Động</option>
                  <option value="BATCH">Hàng loạt</option>
                </select>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={data.logs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Xuất CSV
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-10 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
              </div>
            ) : data.logs.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Chưa có bản ghi tạo mã QR nào khớp bộ lọc.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-3 px-4">Thời gian</th>
                      <th className="py-3 px-3">Nguồn / Loại</th>
                      <th className="py-3 px-4">Đường link / Nội dung tạo QR</th>
                      <th className="py-3 px-3">Định dạng</th>
                      <th className="py-3 px-4">Người tạo</th>
                      <th className="py-3 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {data.logs.map((log) => {
                      const srcMeta = SOURCE_LABELS[log.source] || {
                        label: log.source,
                        badgeClass: "bg-slate-100 text-slate-700",
                      };
                      const linkable = isHttpUrl(log.payload);
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                            {formatDateTime(log.createdAt)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${srcMeta.badgeClass}`}
                            >
                              {srcMeta.label}
                            </span>
                            <span className="ml-1.5 text-[11px] text-slate-500 font-medium">
                              {log.category}
                            </span>
                          </td>
                          <td className="py-3 px-4 max-w-md">
                            {log.title && (
                              <div className="font-semibold text-slate-800 truncate">
                                {log.title}
                              </div>
                            )}
                            <div className="flex items-center gap-1.5 min-w-0">
                              {linkable ? (
                                <a
                                  href={log.payload}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#0F766E] hover:underline font-mono truncate inline-flex items-center gap-1"
                                  title={log.payload}
                                >
                                  <span className="truncate">{log.payload}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              ) : (
                                <span
                                  className="text-slate-700 font-mono truncate"
                                  title={log.payload}
                                >
                                  {log.payload}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] uppercase">
                              {log.format}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {log.user ? (
                              <div>
                                <div className="font-semibold text-slate-800">
                                  {log.user.fullName}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  @{log.user.username}
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div className="font-medium text-slate-600">
                                  Khách vãng lai
                                </div>
                                {log.ipAddress && (
                                  <div className="text-[11px] text-slate-400">
                                    IP: {log.ipAddress}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopyPayload(log.id, log.payload)}
                                title="Sao chép đường link / nội dung"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                {copiedId === log.id ? (
                                  <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLog(log.id)}
                                title="Xóa bản ghi"
                                className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Phân trang */}
            {data.pagination.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Trang {data.pagination.page} / {data.pagination.totalPages} ({data.pagination.totalLogs} bản ghi)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-40 hover:bg-slate-50"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={page >= data.pagination.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(data.pagination.totalPages, p + 1))
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-40 hover:bg-slate-50"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
