"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  Copy,
  Check,
  FileText,
  Maximize2,
  Loader2,
} from "lucide-react";
import { QrStyleConfig } from "@/lib/qr-types";
import {
  createQrInstance,
  renderHighResPngBlob,
  renderSvgBlob,
  triggerBlobDownload,
} from "@/lib/qr-render";

interface QrPreviewPanelProps {
  payload: string;
  style: QrStyleConfig;
  title?: string;
  shortUrl?: string;
  isEmpty?: boolean;
  logOnDownload?: boolean;
  category?: string;
}

const PREVIEW_SIZES = [
  { label: "Nhỏ", value: 200 },
  { label: "Vừa", value: 260 },
  { label: "Lớn", value: 320 },
];

export function QrPreviewPanel({
  payload,
  style,
  title = "ea-sup-qr",
  shortUrl,
  isEmpty = false,
  logOnDownload = false,
  category = "URL",
}: QrPreviewPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [previewSize, setPreviewSize] = useState(260);
  const [downloading, setDownloading] = useState<"png" | "svg" | "pdf" | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  const effectiveData =
    payload && payload.trim().length > 0 ? payload : "https://qr.easupso.com";

  useEffect(() => {
    let active = true;
    const el = containerRef.current;
    if (!el) return;

    createQrInstance(effectiveData, style, previewSize, "svg").then((qr) => {
      if (!active || !containerRef.current) return;
      containerRef.current.innerHTML = "";
      qr.append(containerRef.current);
    });

    return () => {
      active = false;
    };
  }, [effectiveData, style, previewSize]);

  const safeSlugName =
    title
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "ea-sup-qr";

  function recordGeneration(format: "png" | "svg" | "pdf") {
    if (!logOnDownload || isEmpty) return;
    fetch("/api/qr/generation-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        source: "STATIC",
        category,
        title,
        payload: effectiveData,
        format,
      }),
    }).catch(() => {});
  }

  async function handleDownloadPng() {
    setDownloading("png");
    try {
      const blob = await renderHighResPngBlob(effectiveData, style, 2048);
      triggerBlobDownload(blob, `${safeSlugName}-2048px.png`);
      recordGeneration("png");
    } finally {
      setDownloading(null);
    }
  }

  async function handleDownloadSvg() {
    setDownloading("svg");
    try {
      const blob = await renderSvgBlob(effectiveData, style, 1024);
      triggerBlobDownload(blob, `${safeSlugName}.svg`);
      recordGeneration("svg");
    } finally {
      setDownloading(null);
    }
  }

  async function handleDownloadPdf() {
    setDownloading("pdf");
    try {
      const { jsPDF } = await import("jspdf");
      const pngBlob = await renderHighResPngBlob(effectiveData, style, 1200);
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(pngBlob);
      });

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a6", // 105 x 148 mm chuẩn in nhãn
      });

      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 105, 148, "F");

      const qrMm = 80;
      const x = (105 - qrMm) / 2;
      const y = 18;
      const imgHeight = style.frameEnabled ? qrMm * 1.14 : qrMm;
      doc.addImage(dataUrl, "PNG", x, y, qrMm, imgHeight);

      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text("Ea Súp QR Studio • qr.easupso.com", 52.5, 138, {
        align: "center",
      });

      doc.save(`${safeSlugName}-nhan-in.pdf`);
      recordGeneration("pdf");
    } finally {
      setDownloading(null);
    }
  }

  async function handleCopyShortUrl() {
    if (!shortUrl) return;
    await navigator.clipboard.writeText(shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      {/* Header thanh công cụ kích thước */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <Maximize2 className="w-4 h-4 text-[#0F766E]" />
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
            Xem trước trực tiếp
          </span>
        </div>

        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
          {PREVIEW_SIZES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPreviewSize(opt.value)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                previewSize === opt.value
                  ? "bg-[#0F766E] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vùng nền giấy lưới căn chỉnh */}
      <div className="qr-paper-grid p-6 sm:p-8 flex flex-col items-center justify-center min-h-[340px]">
        <div
          className={`transition-all rounded-2xl bg-white p-4 shadow-sm ${
            style.frameEnabled ? "border-[3px]" : "border border-slate-200"
          }`}
          style={{
            borderColor: style.frameEnabled ? style.frameColor : undefined,
          }}
        >
          <div
            ref={containerRef}
            className="flex items-center justify-center [&_svg]:max-w-full [&_svg]:h-auto"
          />
          {style.frameEnabled && (
            <div
              className="mt-3 px-3 py-2 rounded-lg text-center text-white text-sm font-bold tracking-tight"
              style={{ backgroundColor: style.frameColor }}
            >
              {style.frameText || "Quét để xem chi tiết"}
            </div>
          )}
        </div>

        {isEmpty && (
          <p className="mt-3 text-xs text-slate-500 text-center">
            Đang hiển thị mã mẫu. Nhập nội dung ở cột trái để cập nhật tức thì.
          </p>
        )}
      </div>

      {/* Đường dẫn rút gọn nếu là QR động */}
      {shortUrl && (
        <div className="px-4 py-3 bg-teal-50/70 border-t border-teal-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-teal-800">
              Liên kết QR Động
            </span>
            <span className="block text-xs font-mono font-semibold text-[#0F766E] truncate">
              {shortUrl}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyShortUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-xs font-semibold text-[#0F766E] hover:bg-teal-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] shrink-0 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Đã chép
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Sao chép
              </>
            )}
          </button>
        </div>
      )}

      {/* Nút tải xuống tức thì */}
      <div className="p-4 border-t border-slate-200 bg-white space-y-2.5">
        <button
          type="button"
          disabled={downloading !== null}
          onClick={handleDownloadPng}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D9488] active:bg-[#065F46] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 transition-colors"
        >
          {downloading === "png" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Tải PNG chất lượng cao (2048px)
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={downloading !== null}
            onClick={handleDownloadSvg}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-colors"
          >
            {downloading === "svg" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            SVG Vector
          </button>

          <button
            type="button"
            disabled={downloading !== null}
            onClick={handleDownloadPdf}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-colors"
          >
            {downloading === "pdf" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            PDF in nhãn
          </button>
        </div>
      </div>
    </div>
  );
}

