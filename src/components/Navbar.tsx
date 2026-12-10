"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { QrCode, LayoutDashboard, LogIn, LogOut, User, UserPlus } from "lucide-react";

export interface NavbarUser {
  id: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "EDITOR";
}

export function Navbar({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-base font-bold text-slate-900 truncate">
              Ea Súp QR Studio
            </span>
            <span className="hidden sm:block text-[11px] text-slate-500 truncate">
              Hệ sinh thái chuyển đổi số Ea Súp Số
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            href="/"
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
              pathname === "/"
                ? "bg-teal-50 text-[#0F766E]"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Studio QR
          </Link>

          {user ? (
            <>
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                  pathname.startsWith("/dashboard")
                    ? "bg-teal-50 text-[#0F766E]"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Quản lý QR Động</span>
                <span className="sm:hidden">Quản lý</span>
              </Link>

              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-xs font-medium text-slate-700">
                <User className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>
                  {/^[0-9a-f]{8}-[0-9a-f-]{8,}$/i.test(user.fullName)
                    ? "Cán bộ Ea Súp Số"
                    : user.fullName}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white text-[10px] font-semibold text-[#0F766E] border border-slate-200">
                  {user.role}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Thoát</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-colors"
              >
                <UserPlus className="w-4 h-4 text-[#0F766E]" />
                <span>Đăng ký</span>
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] active:bg-[#065F46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập</span>
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

