"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { QrCode, LogIn, Loader2, ArrowLeft, ShieldCheck, Eye, EyeOff } from "lucide-react";

const SSO_ERROR_MESSAGES: Record<string, string> = {
  sso_not_configured: "Đăng nhập SSO chưa được cấu hình trên máy chủ.",
  sso_discovery_failed: "Không thể kết nối đến máy chủ xác thực SSO.",
  sso_denied: "Bạn đã hủy hoặc từ chối cấp quyền đăng nhập SSO.",
  sso_state_invalid: "Phiên đăng nhập SSO hết hạn. Vui lòng thử lại.",
  sso_token_failed: "Không thể xác thực mã đăng nhập với máy chủ SSO.",
  sso_missing_id_token: "Máy chủ SSO không trả về thông tin định danh (id_token).",
  sso_nonce_invalid: "Xác thực bảo mật SSO không hợp lệ.",
  account_locked: "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên.",
  sso_failed: "Đăng nhập SSO thất bại. Vui lòng thử lại.",
};

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ssoStatus, setSsoStatus] = useState<{
    enabled: boolean;
    providerName: string;
  }>({ enabled: false, providerName: "Ea Súp Số SSO" });

  useEffect(() => {
    const errCode = new URLSearchParams(window.location.search).get("error");
    if (errCode && SSO_ERROR_MESSAGES[errCode]) {
      setError(SSO_ERROR_MESSAGES[errCode]);
    }

    fetch("/api/auth/sso/status")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.enabled === "boolean") {
          setSsoStatus({
            enabled: d.enabled,
            providerName: d.providerName || "Ea Súp Số SSO",
          });
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập không thành công.");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Không thể kết nối đến máy chủ.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#0F766E] mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại Studio tạo QR
          </Link>
          <div className="flex items-center justify-center gap-2.5 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold text-slate-900">
              Ea Súp QR Studio
            </span>
          </div>
          <p className="text-sm text-slate-600">
            Đăng nhập dành cho Cán bộ & Quản trị viên
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-5">
          {ssoStatus.enabled && (
            <>
              <a
                href="/api/auth/sso/login"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] active:bg-[#065F46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                Đăng nhập qua {ssoStatus.providerName}
              </a>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="px-3 text-xs text-slate-400 bg-white">
                  Hoặc tài khoản nội bộ
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Tên đăng nhập
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên đăng nhập..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors ${
                ssoStatus.enabled
                  ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  : "bg-[#0F766E] text-white hover:bg-[#0D9488] active:bg-[#065F46]"
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang xác thực...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Đăng nhập hệ thống
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
