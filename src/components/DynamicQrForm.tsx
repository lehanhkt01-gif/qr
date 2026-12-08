"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Shuffle,
  Lock,
  Sparkles,
  Loader2,
  CheckCircle2,
  LogIn,
} from "lucide-react";
import { QrStyleConfig } from "@/lib/qr-types";

interface FolderOption {
  id: string;
  name: string;
  color: string;
}

interface DynamicQrFormProps {
  isAuthenticated: boolean;
  styleConfig: QrStyleConfig;
  appUrl: string;
  onCreated: (shortUrl: string, title: string) => void;
}

export function DynamicQrForm({
  isAuthenticated,
  styleConfig,
  appUrl,
  onCreated,
}: DynamicQrFormProps) {
  const [title, setTitle] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [slug, setSlug] = useState("");
  const [folderId, setFolderId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [maxScans, setMaxScans] = useState("");
  const [enablePin, setEnablePin] = useState(false);
  const [pinCode, setPinCode] = useState("");
  const [folders, setFolders] = useState<FolderOption[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return;
    fetch("/api/folders")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items)) setFolders(d.items);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  function handleRandomSlug() {
    const alphabet = "23456789abcdefghjkmnpqrstuvwxyz";
    let res = "";
    for (let i = 0; i < 6; i++) {
      res += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    setSlug(res);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);

    try {
      const res = await fetch("/api/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          targetUrl,
          slug: slug.trim() || undefined,
          folderId: folderId || null,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          maxScans: maxScans ? Number(maxScans) : null,
          pinCode: enablePin && pinCode.trim() ? pinCode.trim() : null,
          styleConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể tạo mã QR động.");
        setLoading(false);
        return;
      }

      const shortUrl = `${appUrl.replace(/\/$/, "")}/r/${data.item.slug}`;
      setSuccessMsg(`Đã tạo QR Động: ${shortUrl}`);
      onCreated(shortUrl, data.item.title);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-teal-50 text-[#0F766E] flex items-center justify-center">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Tính năng dành cho Cán bộ & Quản trị viên
          </h3>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            QR Động cho phép đổi link đích bất kỳ lúc nào sau khi in ấn, thống kê lượt quét theo ngày và đặt mã PIN bảo vệ.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors"
        >
          <LogIn className="w-4 h-4" />
          Đăng nhập để tạo QR Động
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Tiêu đề mã QR *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Lịch họp tuần 49"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Thư mục / Chiến dịch
          </label>
          <select
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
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
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Đường dẫn đích (URL gốc) *
        </label>
        <input
          type="url"
          required
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          placeholder="https://drive.google.com/..."
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Mã rút gọn (Slug) — để trống sẽ tự sinh ngẫu nhiên
        </label>
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
            <span className="px-2.5 text-xs text-slate-500 font-mono border-r border-slate-200 select-none">
              /r/
            </span>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="lich-tuan"
              className="flex-1 px-3 py-2 bg-white text-sm font-mono focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleRandomSlug}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#0F766E]" />
            Ngẫu nhiên
          </button>
        </div>
      </div>

      {/* Thiết lập thông minh */}
      <div className="pt-2 border-t border-slate-100">
        <span className="block text-xs font-semibold text-slate-600 mb-2.5">
          Thiết lập thông minh (Tùy chọn)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Ngày hết hạn
            </label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Giới hạn lượt quét
            </label>
            <input
              type="number"
              min={1}
              value={maxScans}
              onChange={(e) => setMaxScans(e.target.value)}
              placeholder="Không giới hạn"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 mb-1 cursor-pointer">
              <input
                type="checkbox"
                checked={enablePin}
                onChange={(e) => {
                  setEnablePin(e.target.checked);
                  if (!e.target.checked) setPinCode("");
                }}
                className="rounded border-slate-300 text-[#0F766E]"
              />
              Đặt mã PIN bảo vệ (4–12 số)
            </label>
            {enablePin ? (
              <input
                type="text"
                name="qr_pin_optional"
                autoComplete="off"
                inputMode="numeric"
                pattern="\d{4,12}"
                value={pinCode}
                onChange={(e) =>
                  setPinCode(e.target.value.replace(/\D/g, "").slice(0, 12))
                }
                placeholder="Nhập 4–12 chữ số..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
              />
            ) : (
              <div className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-400">
                Không dùng mã PIN
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#0F766E] font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] active:bg-[#065F46] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang lưu QR Động...
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            Tạo & Lưu Mã QR Động
          </>
        )}
      </button>
    </form>
  );
}

