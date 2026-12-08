import Link from "next/link";
import { AlertCircle, Clock, PauseCircle, ShieldAlert } from "lucide-react";

const STATUS_MESSAGES: Record<
  string,
  { title: string; description: string; icon: "not_found" | "inactive" | "expired" | "limit" }
> = {
  not_found: {
    title: "Không tìm thấy mã QR",
    description:
      "Đường dẫn mã QR này không tồn tại hoặc đã bị xóa khỏi hệ thống Ea Súp QR Studio.",
    icon: "not_found",
  },
  inactive: {
    title: "Mã QR đang tạm dừng",
    description:
      "Quản trị viên đã tạm ngừng hoạt động của mã QR này. Vui lòng liên hệ đơn vị phát hành để biết thêm chi tiết.",
    icon: "inactive",
  },
  expired: {
    title: "Mã QR đã hết hạn",
    description:
      "Thời gian hiệu lực của mã QR này đã kết thúc theo thiết lập của cơ quan ban hành.",
    icon: "expired",
  },
  limit_reached: {
    title: "Đã đạt giới hạn lượt quét",
    description:
      "Mã QR này đã đạt số lượt truy cập tối đa cho phép.",
    icon: "limit",
  },
  invalid_target: {
    title: "Đường dẫn đích không hợp lệ",
    description:
      "Hệ thống đã chặn chuyển hướng vì đường dẫn đích không đáp ứng tiêu chuẩn an toàn.",
    icon: "not_found",
  },
};

export default async function RedirectStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const info =
    STATUS_MESSAGES[reason || "not_found"] || STATUS_MESSAGES.not_found;

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8 text-center">
        <div className="mx-auto mb-5 w-14 h-14 rounded-full bg-teal-50 text-[#0F766E] flex items-center justify-center">
          {info.icon === "expired" && <Clock className="w-7 h-7" />}
          {info.icon === "inactive" && <PauseCircle className="w-7 h-7" />}
          {info.icon === "limit" && <ShieldAlert className="w-7 h-7" />}
          {info.icon === "not_found" && <AlertCircle className="w-7 h-7" />}
        </div>
        <h1 className="text-xl font-bold text-slate-900 mb-2">{info.title}</h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          {info.description}
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors"
        >
          Về trang chủ Ea Súp QR Studio
        </Link>
      </div>
    </main>
  );
}

