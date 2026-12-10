"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  Palette,
  Shapes,
  Image as ImageIcon,
  Frame,
  Upload,
  ShieldCheck,
  X,
  Loader2,
} from "lucide-react";
import {
  CornerDotType,
  CornerSquareType,
  DotsType,
  ErrorCorrectionLevel,
  QrStyleConfig,
} from "@/lib/qr-types";

interface LogoItem {
  id: string;
  name: string;
  filePath: string;
}

interface StyleAccordionProps {
  style: QrStyleConfig;
  onChange: (next: QrStyleConfig) => void;
  isAuthenticated: boolean;
}

const DOT_STYLES: { value: DotsType; label: string }[] = [
  { value: "square", label: "Vuông chuẩn" },
  { value: "rounded", label: "Bo nhẹ" },
  { value: "extra-rounded", label: "Bo tròn" },
  { value: "dots", label: "Chấm tròn" },
  { value: "classy", label: "Vát cạnh" },
  { value: "classy-rounded", label: "Vát bo" },
];

const CORNER_SQUARE_STYLES: { value: CornerSquareType; label: string }[] = [
  { value: "square", label: "Vuông" },
  { value: "extra-rounded", label: "Bo tròn" },
  { value: "dot", label: "Hình tròn" },
];

const CORNER_DOT_STYLES: { value: CornerDotType; label: string }[] = [
  { value: "square", label: "Vuông" },
  { value: "dot", label: "Tròn" },
];

const PRESET_COLORS = [
  "#0F766E",
  "#065F46",
  "#0F172A",
  "#1E3A8A",
  "#B91C1C",
  "#B45309",
];

export function StyleAccordion({
  style,
  onChange,
  isAuthenticated,
}: StyleAccordionProps) {
  const [openSection, setOpenSection] = useState<
    "colors" | "shapes" | "logo" | "frame" | null
  >("colors");
  const [logos, setLogos] = useState<LogoItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    fetch("/api/logos")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items)) setLogos(d.items);
      })
      .catch(() => {});
  }, []);

  const hasLogo = Boolean(style.logoUrl && style.logoUrl.trim().length > 0);

  function update(partial: Partial<QrStyleConfig>) {
    const next = { ...style, ...partial };
    // Tự động khóa Error Correction Level = H khi bật logo
    if (next.logoUrl && next.logoUrl.trim().length > 0) {
      next.errorCorrectionLevel = "H";
    }
    onChange(next);
  }

  async function compressRasterLogoUnder200KB(file: File): Promise<File> {
    const MAX_BYTES = 200 * 1024;
    if (file.type === "image/png" && file.size <= MAX_BYTES) {
      return file;
    }

    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = imgUrl;
      });

      const dimensions = [512, 384, 256, 192, 128];
      for (const maxDim of dimensions) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) break;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const pngBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/png")
        );

        if (pngBlob && (pngBlob.size <= MAX_BYTES || maxDim === 128)) {
          const baseName = file.name.replace(/\.[^.]+$/, "") || "logo";
          return new File([pngBlob], `${baseName}.png`, { type: "image/png" });
        }
      }
      return file;
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploadError("");

    const allowedRaster = ["image/png", "image/jpeg", "image/webp"];
    const isSvg = rawFile.type === "image/svg+xml";

    if (!allowedRaster.includes(rawFile.type) && !isSvg) {
      setUploadError("Chỉ hỗ trợ định dạng PNG, JPG, WebP hoặc SVG.");
      e.target.value = "";
      return;
    }

    if (isSvg && rawFile.size > 200 * 1024) {
      setUploadError("Tệp SVG vượt quá 200KB. Vui lòng dùng ảnh PNG/JPG để hệ thống tự động nén.");
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const file = isSvg ? rawFile : await compressRasterLogoUnder200KB(rawFile);

      // Nếu đã đăng nhập -> lưu lên thư viện máy chủ; nếu là khách -> dùng DataURL tạm trên trình duyệt
      if (isAuthenticated) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("name", file.name.replace(/\.[^.]+$/, ""));
        const res = await fetch("/api/logos", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          setUploadError(data.error || "Không thể tải lên logo.");
        } else {
          setLogos((prev) => [data.item, ...prev]);
          update({ logoUrl: data.item.filePath });
        }
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            update({ logoUrl: reader.result });
          }
        };
        reader.readAsDataURL(file);
      }
    } catch {
      setUploadError("Lỗi khi xử lý hoặc tải lên logo.");
    } finally {
      setUploading(false);
    }
    e.target.value = "";
  }

  const toggle = (key: "colors" | "shapes" | "logo" | "frame") =>
    setOpenSection((prev) => (prev === key ? null : key));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200 overflow-hidden">
      {/* 1. Màu sắc & Nền */}
      <div>
        <button
          type="button"
          onClick={() => toggle("colors")}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
        >
          <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
            <Palette className="w-4 h-4 text-[#0F766E]" />
            Màu sắc & Nền mã QR
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${
              openSection === "colors" ? "rotate-180" : ""
            }`}
          />
        </button>

        {openSection === "colors" && (
          <div className="px-4 pb-4 pt-1 space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-2">
                Bảng màu cơ quan gợi ý
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => update({ colorPrimary: c })}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      style.colorPrimary.toUpperCase() === c
                        ? "border-slate-900 scale-110"
                        : "border-white shadow-sm hover:scale-105"
                    }`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Màu chính mắt QR
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={style.colorPrimary}
                    onChange={(e) => update({ colorPrimary: e.target.value })}
                    className="w-9 h-9 rounded border border-slate-300 cursor-pointer p-0.5 bg-white"
                  />
                  <input
                    type="text"
                    value={style.colorPrimary}
                    onChange={(e) => update({ colorPrimary: e.target.value })}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Màu nền
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={style.backgroundColor}
                    onChange={(e) => update({ backgroundColor: e.target.value })}
                    className="w-9 h-9 rounded border border-slate-300 cursor-pointer p-0.5 bg-white"
                  />
                  <input
                    type="text"
                    value={style.backgroundColor}
                    onChange={(e) => update({ backgroundColor: e.target.value })}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.useGradient}
                  onChange={(e) => update({ useGradient: e.target.checked })}
                  className="rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                />
                Chuyển sắc 2 màu nhẹ
              </label>

              {style.useGradient && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Màu phụ:</span>
                  <input
                    type="color"
                    value={style.colorSecondary}
                    onChange={(e) => update({ colorSecondary: e.target.value })}
                    className="w-8 h-8 rounded border border-slate-300 cursor-pointer p-0.5 bg-white"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Kiểu dáng hạt & Góc định vị */}
      <div>
        <button
          type="button"
          onClick={() => toggle("shapes")}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
        >
          <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
            <Shapes className="w-4 h-4 text-[#0F766E]" />
            Kiểu dáng hạt & Góc định vị
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${
              openSection === "shapes" ? "rotate-180" : ""
            }`}
          />
        </button>

        {openSection === "shapes" && (
          <div className="px-4 pb-4 pt-1 space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-2">
                Hình dáng hạt QR
              </span>
              <div className="grid grid-cols-3 gap-2">
                {DOT_STYLES.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => update({ dotsType: d.value })}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      style.dotsType === d.value
                        ? "border-[#0F766E] bg-teal-50 text-[#0F766E]"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  Viền 3 góc định vị
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {CORNER_SQUARE_STYLES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => update({ cornersSquareType: c.value })}
                      className={`px-2 py-1.5 rounded-lg border text-xs font-medium ${
                        style.cornersSquareType === c.value
                          ? "border-[#0F766E] bg-teal-50 text-[#0F766E]"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  Tâm góc định vị
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {CORNER_DOT_STYLES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => update({ cornersDotType: c.value })}
                      className={`px-2 py-1.5 rounded-lg border text-xs font-medium ${
                        style.cornersDotType === c.value
                          ? "border-[#0F766E] bg-teal-50 text-[#0F766E]"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Gắn Logo chống lỗi */}
      <div>
        <button
          type="button"
          onClick={() => toggle("logo")}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
        >
          <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
            <ImageIcon className="w-4 h-4 text-[#0F766E]" />
            Logo cơ quan & Chống lỗi
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${
              openSection === "logo" ? "rotate-180" : ""
            }`}
          />
        </button>

        {openSection === "logo" && (
          <div className="px-4 pb-4 pt-1 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => update({ logoUrl: "" })}
                className={`p-2 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1 h-20 ${
                  !hasLogo
                    ? "border-[#0F766E] bg-teal-50 text-[#0F766E]"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <X className="w-4 h-4" />
                Không logo
              </button>

              {logos.map((logo) => (
                <button
                  key={logo.id}
                  type="button"
                  onClick={() => update({ logoUrl: logo.filePath })}
                  className={`p-2 rounded-xl border text-[11px] font-medium flex flex-col items-center justify-center gap-1.5 h-20 transition-colors ${
                    style.logoUrl === logo.filePath
                      ? "border-[#0F766E] bg-teal-50 text-[#0F766E]"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <img
                    src={logo.filePath}
                    alt={logo.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.opacity = "0.25";
                    }}
                    className="w-8 h-8 object-contain"
                  />
                  <span className="truncate w-full text-center">{logo.name}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors">
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-[#0F766E]" />
                )}
                Tải lên logo (Tự động nén &lt; 200KB)
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
              </label>

              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>Mức sửa lỗi:</span>
                {hasLogo ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 text-[#0F766E] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />H (30% - Tự động khóa)
                  </span>
                ) : (
                  <select
                    value={style.errorCorrectionLevel}
                    onChange={(e) =>
                      update({
                        errorCorrectionLevel: e.target
                          .value as ErrorCorrectionLevel,
                      })
                    }
                    className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                  >
                    <option value="L">L (7%)</option>
                    <option value="M">M (15%)</option>
                    <option value="Q">Q (25%)</option>
                    <option value="H">H (30%)</option>
                  </select>
                )}
              </div>
            </div>

            {uploadError && (
              <p className="text-xs text-red-600 font-medium">{uploadError}</p>
            )}
          </div>
        )}
      </div>

      {/* 4. Khung viền & Nhãn kêu gọi (Frame & CTA) */}
      <div>
        <button
          type="button"
          onClick={() => toggle("frame")}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
        >
          <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
            <Frame className="w-4 h-4 text-[#0F766E]" />
            Khung viền & Nhãn kêu gọi (CTA)
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${
              openSection === "frame" ? "rotate-180" : ""
            }`}
          />
        </button>

        {openSection === "frame" && (
          <div className="px-4 pb-4 pt-1 space-y-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={style.frameEnabled}
                onChange={(e) => update({ frameEnabled: e.target.checked })}
                className="rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
              />
              Bật khung viền & chữ hướng dẫn khi xuất PNG/PDF
            </label>

            {style.frameEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nội dung nhãn (CTA)
                  </label>
                  <input
                    type="text"
                    maxLength={48}
                    value={style.frameText}
                    onChange={(e) => update({ frameText: e.target.value })}
                    placeholder="Ví dụ: Quét để xem tài liệu"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Màu khung
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={style.frameColor}
                      onChange={(e) => update({ frameColor: e.target.value })}
                      className="w-9 h-9 rounded border border-slate-300 cursor-pointer p-0.5 bg-white"
                    />
                    <input
                      type="text"
                      value={style.frameColor}
                      onChange={(e) => update({ frameColor: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

