import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ea Súp QR Studio — Tạo & Quản lý Mã QR Đa Năng",
  description:
    "Hệ thống tạo mã QR tĩnh, QR động, tạo hàng loạt và kiểm tra mã QR thuộc Hệ sinh thái chuyển đổi số Ea Súp Số.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased bg-[#F8FAFC] text-slate-900">
        {children}
      </body>
    </html>
  );
}
