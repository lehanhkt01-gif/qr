import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://qr.easupso.com"
  ),
  title: "Ea Súp QR Studio — Tạo & Quản lý Mã QR Đa Năng",
  description:
    "Hệ thống tạo mã QR tĩnh, QR động, tạo hàng loạt và kiểm tra mã QR thuộc Hệ sinh thái chuyển đổi số Ea Súp Số.",
  icons: {
    icon: "/site-icon.jpg",
    shortcut: "/site-icon.jpg",
    apple: "/site-icon.jpg",
  },
  openGraph: {
    title: "Ea Súp QR Studio — Tạo & Quản lý Mã QR Đa Năng",
    description:
      "Hệ thống tạo mã QR tĩnh, QR động, tạo hàng loạt và kiểm tra mã QR thuộc Hệ sinh thái chuyển đổi số Ea Súp Số.",
    images: [
      {
        url: "/site-icon.jpg",
        width: 1024,
        height: 1024,
        alt: "Ea Súp QR Studio",
      },
    ],
  },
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
