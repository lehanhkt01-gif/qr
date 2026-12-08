"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Lock, ArrowRight, Loader2 } from "lucide-react";

export default function PinVerifyPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const [pinCode, setPinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pinCode.trim()) {
      setError("Vui lòng nhập mã PIN.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/r/${encodeURIComponent(slug)}/verify-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Mã PIN không chính xác.");
        setLoading(false);
        return;
      }
      window.location.href = data.targetUrl;
    } catch {
      setError("Không thể kết nối đến máy chủ.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Tài liệu được bảo vệ bằng mã PIN
            </h1>
            <p className="text-xs text-slate-500">
              Mã rút gọn: <span className="font-mono text-slate-700">/{slug}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="pinCode"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Nhập mã PIN để tiếp tục
            </label>
            <input
              id="pinCode"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              placeholder="Nhập 4–12 chữ số..."
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                error
                  ? "border-red-500 focus-visible:ring-red-500"
                  : "border-slate-300 hover:border-slate-400"
              }`}
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] active:bg-[#065F46] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang kiểm tra...
              </>
            ) : (
              <>
                Mở liên kết đích
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

