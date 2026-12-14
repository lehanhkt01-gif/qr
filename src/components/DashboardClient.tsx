"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  FolderPlus,
  Plus,
  Copy,
  Check,
  BarChart3,
  Pencil,
  Trash2,
  Power,
  Lock,
  ExternalLink,
  Users,
  Image as ImageIcon,
  DatabaseZap,
  X,
  Loader2,
  UserPlus,
  Shield,
  Download,
  Eye,
  EyeOff,
  Activity,
} from "lucide-react";
import { NavbarUser } from "./Navbar";
import { DEFAULT_QR_STYLE, QrStyleConfig } from "@/lib/qr-types";
import { renderHighResPngBlob, triggerBlobDownload } from "@/lib/qr-render";
import { AdminQrStatsPanel } from "./AdminQrStatsPanel";

interface FolderItem {
  id: string;
  name: string;
  color: string;
  _count?: { qrCodes: number };
}

interface QrItem {
  id: string;
  title: string;
  slug: string;
  targetUrl: string;
  isActive: boolean;
  expiresAt: string | null;
  maxScans: number | null;
  scanCount: number;
  hasPin: boolean;
  folderId: string | null;
  folder: { id: string; name: string; color: string } | null;
  styleConfig: QrStyleConfig;
  createdAt: string;
  createdBy?: { id: string; fullName: string; username: string };
}

interface AnalyticsData {
  days: number;
  totalInPeriod: number;
  daily: { date: string; count: number }[];
  byOs: { name: string; count: number }[];
  byBrowser: { name: string; count: number }[];
  byDevice: { name: string; count: number }[];
}

interface LogoItem {
  id: string;
  name: string;
  filePath: string;
  isBuiltin?: boolean;
}

interface UserItem {
  id: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "EDITOR";
  isActive: boolean;
  createdAt: string;
  _count?: { qrCodes: number };
}

export function DashboardClient({
  user,
  appUrl,
}: {
  user: NavbarUser;
  appUrl: string;
}) {
  const [activeTab, setActiveTab] = useState<"qr" | "stats" | "logos" | "users">(
    "qr"
  );

  // QR list state
  const [qrList, setQrList] = useState<QrItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [search, setSearch] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loadingQr, setLoadingQr] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New folder state
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);

  // Edit modal state
  const [editingQr, setEditingQr] = useState<QrItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTargetUrl, setEditTargetUrl] = useState("");
  const [editFolderId, setEditFolderId] = useState("");
  const [editExpiresAt, setEditExpiresAt] = useState("");
  const [editMaxScans, setEditMaxScans] = useState("");
  const [editPinCode, setEditPinCode] = useState("");
  const [editClearPin, setEditClearPin] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  // Analytics modal state
  const [analyticsQr, setAnalyticsQr] = useState<QrItem | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState<7 | 30>(7);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Logos & Maintenance state
  const [logos, setLogos] = useState<LogoItem[]>([]);
  const [cleanupMsg, setCleanupMsg] = useState("");
  const [cleaningLogs, setCleaningLogs] = useState(false);

  // Users state (Admin)
  const [usersList, setUsersList] = useState<UserItem[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState<"EDITOR" | "ADMIN">("EDITOR");
  const [userError, setUserError] = useState("");
  const [creatingUser, setCreatingUser] = useState(false);

  const loadQrAndFolders = useCallback(async () => {
    setLoadingQr(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (folderFilter) params.set("folderId", folderFilter);
      if (statusFilter) params.set("status", statusFilter);

      const [qrRes, folderRes] = await Promise.all([
        fetch(`/api/qr?${params.toString()}`),
        fetch("/api/folders"),
      ]);
      const qrJson = await qrRes.json();
      const folderJson = await folderRes.json();
      if (Array.isArray(qrJson.items)) setQrList(qrJson.items);
      if (Array.isArray(folderJson.items)) setFolders(folderJson.items);
    } finally {
      setLoadingQr(false);
    }
  }, [search, folderFilter, statusFilter]);

  useEffect(() => {
    loadQrAndFolders();
  }, [loadQrAndFolders]);

  useEffect(() => {
    if (activeTab === "logos") {
      fetch("/api/logos")
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.items)) setLogos(d.items);
        })
        .catch(() => {});
    } else if (activeTab === "users" && user.role === "ADMIN") {
      fetch("/api/users")
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.items)) setUsersList(d.items);
        })
        .catch(() => {});
    }
  }, [activeTab, user.role]);

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      if (res.ok) {
        setNewFolderName("");
        await loadQrAndFolders();
      }
    } finally {
      setCreatingFolder(false);
    }
  }

  async function handleCopyShortUrl(qr: QrItem) {
    const url = `${appUrl.replace(/\/$/, "")}/r/${qr.slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(qr.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleToggleActive(qr: QrItem) {
    const res = await fetch(`/api/qr/${qr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !qr.isActive }),
    });
    if (res.ok) {
      setQrList((prev) =>
        prev.map((item) =>
          item.id === qr.id ? { ...item, isActive: !qr.isActive } : item
        )
      );
    }
  }

  async function handleDeleteQr(qr: QrItem) {
    if (!confirm(`Bạn có chắc muốn xóa mã QR "${qr.title}"?`)) return;
    const res = await fetch(`/api/qr/${qr.id}`, { method: "DELETE" });
    if (res.ok) {
      setQrList((prev) => prev.filter((item) => item.id !== qr.id));
    }
  }

  function openEditModal(qr: QrItem) {
    setEditingQr(qr);
    setEditTitle(qr.title);
    setEditTargetUrl(qr.targetUrl);
    setEditFolderId(qr.folderId || "");
    setEditExpiresAt(
      qr.expiresAt ? new Date(qr.expiresAt).toISOString().slice(0, 16) : ""
    );
    setEditMaxScans(qr.maxScans ? String(qr.maxScans) : "");
    setEditPinCode("");
    setEditClearPin(false);
    setEditError("");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingQr) return;
    setSavingEdit(true);
    setEditError("");

    try {
      const res = await fetch(`/api/qr/${editingQr.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          targetUrl: editTargetUrl,
          folderId: editFolderId || null,
          expiresAt: editExpiresAt
            ? new Date(editExpiresAt).toISOString()
            : null,
          maxScans: editMaxScans ? Number(editMaxScans) : null,
          pinCode: editPinCode.trim() || undefined,
          clearPin: editClearPin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Không thể lưu thay đổi.");
        setSavingEdit(false);
        return;
      }
      setEditingQr(null);
      await loadQrAndFolders();
    } catch {
      setEditError("Lỗi kết nối máy chủ.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function openAnalytics(qr: QrItem, days: 7 | 30 = 7) {
    setAnalyticsQr(qr);
    setAnalyticsDays(days);
    setLoadingAnalytics(true);
    try {
      const res = await fetch(`/api/qr/${qr.id}?days=${days}`);
      const data = await res.json();
      if (res.ok && data.analytics) {
        setAnalyticsData(data.analytics);
      }
    } finally {
      setLoadingAnalytics(false);
    }
  }

  async function handleDownloadQrPng(qr: QrItem) {
    const shortUrl = `${appUrl.replace(/\/$/, "")}/r/${qr.slug}`;
    const style = { ...DEFAULT_QR_STYLE, ...(qr.styleConfig || {}) };
    const blob = await renderHighResPngBlob(shortUrl, style, 2048);
    triggerBlobDownload(blob, `${qr.slug}-2048px.png`);
  }

  async function handleCleanupLogs() {
    if (
      !confirm(
        "Xóa nhật ký quét (QrScanLog) cũ hơn 180 ngày? Tổng số lượt quét trên mỗi mã QR vẫn được giữ nguyên."
      )
    ) {
      return;
    }
    setCleaningLogs(true);
    setCleanupMsg("");
    try {
      const res = await fetch("/api/qr/cleanup-logs", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setCleanupMsg(
          `Đã dọn dẹp ${data.deletedCount} bản ghi nhật ký cũ hơn 180 ngày.`
        );
      }
    } finally {
      setCleaningLogs(false);
    }
  }

  async function handleDeleteLogo(id: string) {
    if (!confirm("Xóa logo này khỏi thư viện?")) return;
    const res = await fetch(`/api/logos/${id}`, { method: "DELETE" });
    if (res.ok) {
      setLogos((prev) => prev.filter((l) => l.id !== id));
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setUserError("");
    setCreatingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          fullName: newFullName,
          password: newPassword,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserError(data.error || "Không thể tạo tài khoản.");
      } else {
        setUsersList((prev) => [data.item, ...prev]);
        setNewUsername("");
        setNewFullName("");
        setNewPassword("");
      }
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleToggleUserActive(u: UserItem) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (res.ok) {
      setUsersList((prev) =>
        prev.map((item) =>
          item.id === u.id ? { ...item, isActive: !u.isActive } : item
        )
      );
    }
  }

  async function handleChangeUserRole(u: UserItem, nextRole: "ADMIN" | "EDITOR") {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      setUsersList((prev) =>
        prev.map((item) =>
          item.id === u.id ? { ...item, role: nextRole } : item
        )
      );
    }
  }

  async function handleDeleteUser(u: UserItem) {
    if (!confirm(`Xóa tài khoản "${u.fullName}" (@${u.username})? Toàn bộ QR do tài khoản này tạo cũng sẽ bị xóa.`)) {
      return;
    }
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    if (res.ok) {
      setUsersList((prev) => prev.filter((item) => item.id !== u.id));
    }
  }

  const maxDailyCount = analyticsData
    ? Math.max(1, ...analyticsData.daily.map((d) => d.count))
    : 1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Bảng điều khiển Quản trị QR Động
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Quản lý chiến dịch QR, cập nhật liên kết đích tức thì và theo dõi thống kê lượt quét.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Tạo mã QR mới
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("qr")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === "qr"
              ? "bg-[#0F766E] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Danh sách QR Động ({qrList.length})
        </button>

        {user.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => setActiveTab("stats")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === "stats"
                ? "bg-[#0F766E] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Activity className="w-4 h-4" />
            Thống kê & Nhật ký tạo QR
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("logos")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === "logos"
              ? "bg-[#0F766E] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          Thư viện Logo & Bảo trì
        </button>

        {user.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === "users"
                ? "bg-[#0F766E] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Users className="w-4 h-4" />
            Quản lý Cán bộ
          </button>
        )}
      </div>

      {/* TAB 1: DANH SÁCH QR ĐỘNG */}
      {activeTab === "qr" && (
        <div className="space-y-4">
          {/* Filter & Create folder bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tiêu đề, slug, link đích..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                />
              </div>

              <select
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">Tất cả thư mục</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">Mọi trạng thái</option>
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Đã tạm dừng</option>
              </select>
            </div>

            <form
              onSubmit={handleCreateFolder}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Tên thư mục mới..."
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm w-44"
              />
              <button
                type="submit"
                disabled={creatingFolder || !newFolderName.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <FolderPlus className="w-4 h-4 text-[#0F766E]" />
                Thêm thư mục
              </button>
            </form>
          </div>

          {/* QR Table / List */}
          {loadingQr ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#0F766E]" />
              Đang tải danh sách mã QR...
            </div>
          ) : qrList.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                Chưa có mã QR động nào phù hợp.
              </p>
              <p className="text-xs text-slate-500">
                Nhấn &quot;Tạo mã QR mới&quot; và chọn tab QR Động để bắt đầu.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {qrList.map((qr) => {
                const shortUrl = `${appUrl.replace(/\/$/, "")}/r/${qr.slug}`;
                return (
                  <div
                    key={qr.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-slate-300 transition-colors"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {qr.title}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            qr.isActive
                              ? "bg-teal-50 text-[#0F766E]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {qr.isActive ? "Hoạt động" : "Tạm dừng"}
                        </span>
                        {qr.folder && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">
                            {qr.folder.name}
                          </span>
                        )}
                        {qr.hasPin && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800">
                            <Lock className="w-3 h-3" />
                            PIN
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#0F766E]">
                          {shortUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyShortUrl(qr)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          {copiedId === qr.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#0F766E]" />
                              Đã chép
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Sao chép
                            </>
                          )}
                        </button>
                      </div>

                      <p className="text-xs text-slate-500 truncate max-w-2xl flex items-center gap-1">
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{qr.targetUrl}</span>
                      </p>
                      {user.role === "ADMIN" && qr.createdBy && (
                        <p className="text-[11px] text-slate-400">
                          Tạo bởi: <span className="font-medium text-slate-600">{qr.createdBy.fullName}</span> (@{qr.createdBy.username})
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-center mr-1">
                        <span className="block text-sm font-bold text-slate-900">
                          {qr.scanCount}
                        </span>
                        <span className="block text-[10px] text-slate-500 uppercase">
                          Lượt quét
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openAnalytics(qr, 7)}
                        title="Xem thống kê"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <BarChart3 className="w-4 h-4 text-[#0F766E]" />
                        Thống kê
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadQrPng(qr)}
                        title="Tải PNG 2048px"
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <Download className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(qr)}
                        title="Chỉnh sửa link đích & thiết lập"
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(qr)}
                        title={qr.isActive ? "Tạm dừng" : "Kích hoạt"}
                        className={`p-2 rounded-lg border ${
                          qr.isActive
                            ? "border-slate-200 text-[#0F766E] hover:bg-teal-50"
                            : "border-slate-200 text-slate-400 hover:bg-slate-50"
                        }`}
                      >
                        <Power className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteQr(qr)}
                        title="Xóa mã QR"
                        className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB THỐNG KÊ & NHẬT KÝ TẠO QR (CHỈ ADMIN) */}
      {activeTab === "stats" && user.role === "ADMIN" && <AdminQrStatsPanel />}

      {/* TAB 2: THƯ VIỆN LOGO & BẢO TRÌ */}
      {activeTab === "logos" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h3 className="text-base font-bold text-slate-900 mb-3">
              Thư viện Logo cơ quan & Hệ sinh thái
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {logos.map((logo) => (
                <div
                  key={logo.id}
                  className="border border-slate-200 rounded-xl p-3 flex flex-col items-center gap-2 relative"
                >
                  <img
                    src={logo.filePath}
                    alt={logo.name}
                    className="w-12 h-12 object-contain"
                  />
                  <span className="text-xs font-medium text-slate-700 text-center truncate w-full">
                    {logo.name}
                  </span>
                  {!logo.isBuiltin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteLogo(logo.id)}
                      className="text-[11px] text-red-600 hover:underline"
                    >
                      Xóa
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {user.role === "ADMIN" && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <DatabaseZap className="w-5 h-5 text-[#0F766E]" />
                <h3 className="text-base font-bold text-slate-900">
                  Bảo trì cơ sở dữ liệu
                </h3>
              </div>
              <p className="text-xs text-slate-600">
                Dọn dẹp các bản ghi nhật ký quét (QrScanLog) cũ hơn 180 ngày để giữ PostgreSQL gọn nhẹ. Tổng số lượt quét trên mỗi mã QR vẫn được giữ nguyên.
              </p>
              {cleanupMsg && (
                <p className="text-xs font-semibold text-[#0F766E]">
                  {cleanupMsg}
                </p>
              )}
              <button
                type="button"
                disabled={cleaningLogs}
                onClick={handleCleanupLogs}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                {cleaningLogs ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <DatabaseZap className="w-4 h-4 text-[#0F766E]" />
                )}
                Dọn dẹp nhật ký cũ hơn 180 ngày
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: QUẢN LÝ CÁN BỘ (ADMIN ONLY) */}
      {activeTab === "users" && user.role === "ADMIN" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5"
          >
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0F766E]" />
              Tạo tài khoản Cán bộ
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tên đăng nhập *
              </label>
              <input
                type="text"
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="canbo.easup"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Họ và tên *
              </label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Nguyễn Văn B"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mật khẩu (tối thiểu 8 ký tự) *
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vai trò
              </label>
              <select
                value={newRole}
                onChange={(e) =>
                  setNewRole(e.target.value as "EDITOR" | "ADMIN")
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="EDITOR">Cán bộ (EDITOR)</option>
                <option value="ADMIN">Quản trị viên (ADMIN)</option>
              </select>
            </div>

            {userError && (
              <p className="text-xs text-red-600 font-medium">{userError}</p>
            )}

            <button
              type="submit"
              disabled={creatingUser}
              className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] disabled:opacity-60"
            >
              {creatingUser ? "Đang tạo..." : "Tạo tài khoản"}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm text-slate-900">
              Danh sách tài khoản ({usersList.length})
            </div>
            <div className="divide-y divide-slate-200">
              {usersList.map((u) => (
                <div
                  key={u.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {u.fullName}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                        <Shield className="w-3 h-3 text-[#0F766E]" />
                        {u.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      @{u.username} • {u._count?.qrCodes ?? 0} mã QR
                    </p>
                  </div>

                  {u.id !== user.id && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          handleChangeUserRole(
                            u,
                            e.target.value as "ADMIN" | "EDITOR"
                          )
                        }
                        aria-label={`Phân quyền cho ${u.fullName}`}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                      >
                        <option value="EDITOR">EDITOR</option>
                        <option value="ADMIN">ADMIN (Toàn quyền)</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => handleToggleUserActive(u)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                          u.isActive
                            ? "border-slate-300 text-slate-700 hover:bg-amber-50 hover:text-amber-800"
                            : "border-teal-200 bg-teal-50 text-[#0F766E]"
                        }`}
                      >
                        {u.isActive ? "Khóa" : "Mở khóa"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u)}
                        title="Xóa tài khoản"
                        className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHỈNH SỬA QR ĐỘNG */}
      {editingQr && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Chỉnh sửa QR Động (/{editingQr.slug})
              </h3>
              <button
                type="button"
                onClick={() => setEditingQr(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tiêu đề
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Đường dẫn đích (URL)
                </label>
                <input
                  type="url"
                  required
                  value={editTargetUrl}
                  onChange={(e) => setEditTargetUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Thư mục
                  </label>
                  <select
                    value={editFolderId}
                    onChange={(e) => setEditFolderId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="">-- Không phân loại --</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Giới hạn lượt quét
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editMaxScans}
                    onChange={(e) => setEditMaxScans(e.target.value)}
                    placeholder="Không giới hạn"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ngày hết hạn
                  </label>
                  <input
                    type="datetime-local"
                    value={editExpiresAt}
                    onChange={(e) => setEditExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Đổi mã PIN mới (4–12 số)
                  </label>
                  <input
                    type="text"
                    name="edit_qr_pin_optional"
                    autoComplete="off"
                    inputMode="numeric"
                    value={editPinCode}
                    onChange={(e) =>
                      setEditPinCode(
                        e.target.value.replace(/\D/g, "").slice(0, 12)
                      )
                    }
                    placeholder="Để trống nếu giữ nguyên"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              {editingQr.hasPin && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editClearPin}
                    onChange={(e) => setEditClearPin(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F766E]"
                  />
                  Gỡ bỏ mã PIN bảo vệ hiện tại
                </label>
              )}

              {editError && (
                <p className="text-xs text-red-600 font-medium">{editError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingQr(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D9488] disabled:opacity-60"
                >
                  {savingEdit ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THỐNG KÊ LƯỢT QUÉT */}
      {analyticsQr && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Thống kê lượt quét: {analyticsQr.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Tổng lượt quét tích lũy:{" "}
                  <strong className="text-[#0F766E]">
                    {analyticsQr.scanCount}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnalyticsQr(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => openAnalytics(analyticsQr, 7)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  analyticsDays === 7
                    ? "bg-[#0F766E] text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                7 ngày qua
              </button>
              <button
                type="button"
                onClick={() => openAnalytics(analyticsQr, 30)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  analyticsDays === 30
                    ? "bg-[#0F766E] text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                30 ngày qua
              </button>
            </div>

            {loadingAnalytics || !analyticsData ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#0F766E]" />
                Đang tải biểu đồ...
              </div>
            ) : (
              <div className="space-y-5">
                {/* Biểu đồ cột theo ngày */}
                <div className="border border-slate-200 rounded-xl p-4">
                  <span className="block text-xs font-semibold text-slate-700 mb-3">
                    Lượt quét theo ngày ({analyticsData.totalInPeriod} lượt trong{" "}
                    {analyticsData.days} ngày)
                  </span>
                  <div className="flex items-end gap-1 h-36">
                    {analyticsData.daily.map((d) => {
                      const heightPct = Math.round(
                        (d.count / maxDailyCount) * 100
                      );
                      return (
                        <div
                          key={d.date}
                          className="flex-1 flex flex-col items-center justify-end h-full group"
                          title={`${d.date}: ${d.count} lượt`}
                        >
                          <div
                            className="w-full bg-[#0F766E] rounded-t transition-all min-h-[2px]"
                            style={{ height: `${Math.max(3, heightPct)}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1.5 font-mono">
                    <span>{analyticsData.daily[0]?.date}</span>
                    <span>
                      {
                        analyticsData.daily[analyticsData.daily.length - 1]
                          ?.date
                      }
                    </span>
                  </div>
                </div>

                {/* Hệ điều hành & Trình duyệt */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-xl p-4">
                    <span className="block text-xs font-semibold text-slate-700 mb-2">
                      Hệ điều hành / Thiết bị
                    </span>
                    {analyticsData.byOs.length === 0 ? (
                      <p className="text-xs text-slate-400">Chưa có dữ liệu</p>
                    ) : (
                      <ul className="space-y-1.5 text-xs">
                        {analyticsData.byOs.map((item) => (
                          <li
                            key={item.name}
                            className="flex items-center justify-between"
                          >
                            <span className="text-slate-700">{item.name}</span>
                            <span className="font-semibold text-slate-900">
                              {item.count}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-xl p-4">
                    <span className="block text-xs font-semibold text-slate-700 mb-2">
                      Trình duyệt / Ứng dụng quét
                    </span>
                    {analyticsData.byBrowser.length === 0 ? (
                      <p className="text-xs text-slate-400">Chưa có dữ liệu</p>
                    ) : (
                      <ul className="space-y-1.5 text-xs">
                        {analyticsData.byBrowser.map((item) => (
                          <li
                            key={item.name}
                            className="flex items-center justify-between"
                          >
                            <span className="text-slate-700">{item.name}</span>
                            <span className="font-semibold text-slate-900">
                              {item.count}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

