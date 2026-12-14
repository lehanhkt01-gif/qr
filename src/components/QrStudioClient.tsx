"use client";

import { useCallback, useState } from "react";
import { QrCode, Zap, Layers, ScanLine } from "lucide-react";
import { DEFAULT_QR_STYLE, QrStyleConfig } from "@/lib/qr-types";
import { StaticTemplateForm } from "./StaticTemplateForm";
import { DynamicQrForm } from "./DynamicQrForm";
import { BatchGenerator } from "./BatchGenerator";
import { QrScannerPanel } from "./QrScannerPanel";
import { StyleAccordion } from "./StyleAccordion";
import { QrPreviewPanel } from "./QrPreviewPanel";

type StudioMode = "static" | "dynamic" | "batch" | "scan";

interface QrStudioClientProps {
  isAuthenticated: boolean;
  appUrl: string;
}

const MODE_TABS: {
  id: StudioMode;
  label: string;
  icon: typeof QrCode;
}[] = [
  { id: "static", label: "QR Tĩnh", icon: QrCode },
  { id: "dynamic", label: "QR Động", icon: Zap },
  { id: "batch", label: "Tạo Hàng Loạt", icon: Layers },
  { id: "scan", label: "Quét kiểm tra QR", icon: ScanLine },
];

export function QrStudioClient({
  isAuthenticated,
  appUrl,
}: QrStudioClientProps) {
  const [mode, setMode] = useState<StudioMode>("static");
  const [staticPayload, setStaticPayload] = useState("https://easupso.com");
  const [staticCategory, setStaticCategory] = useState("URL");
  const [titleHint, setTitleHint] = useState("qr-link");
  const [dynamicShortUrl, setDynamicShortUrl] = useState("");
  const [dynamicTitle, setDynamicTitle] = useState("");
  const [styleConfig, setStyleConfig] =
    useState<QrStyleConfig>(DEFAULT_QR_STYLE);

  const handleStaticChange = useCallback(
    (payload: string, hint: string, category?: string) => {
      setStaticPayload(payload);
      setTitleHint(hint);
      if (category) setStaticCategory(category);
    },
    []
  );

  const handleDynamicCreated = useCallback(
    (shortUrl: string, title: string) => {
      setDynamicShortUrl(shortUrl);
      setDynamicTitle(title);
    },
    []
  );

  const previewPayload =
    mode === "dynamic"
      ? dynamicShortUrl || `${appUrl.replace(/\/$/, "")}/r/mau-qr-dong`
      : staticPayload;

  const previewTitle =
    mode === "dynamic" ? dynamicTitle || "qr-dong" : titleHint;

  const isEmpty =
    mode === "static"
      ? staticPayload.trim().length === 0
      : mode === "dynamic" && !dynamicShortUrl;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Tiêu đề trang sạch chuẩn Hallmark, không italic, không gradient tím */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Studio Thiết kế & Quản lý Mã QR
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tạo mã QR Tĩnh tức thì, QR Động theo dõi lượt quét, in nhãn hàng loạt A4 và kiểm tra độ nhạy bằng camera.
        </p>
      </div>

      {/* Bố cục 2 cột Split Studio: Trái 60% | Phải 40% sticky */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cột trái (60% -> 7/12 cột) */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          {/* Thanh chọn chế độ */}
          <div
            role="tablist"
            aria-label="Chế độ tạo mã QR"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-white border border-slate-200 rounded-2xl shadow-sm"
          >
            {MODE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                    active
                      ? "bg-[#0F766E] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Nội dung theo chế độ */}
          {mode === "static" && (
            <StaticTemplateForm onPayloadChange={handleStaticChange} />
          )}

          {mode === "dynamic" && (
            <DynamicQrForm
              isAuthenticated={isAuthenticated}
              styleConfig={styleConfig}
              appUrl={appUrl}
              onCreated={handleDynamicCreated}
            />
          )}

          {mode === "batch" && (
            <BatchGenerator
              styleConfig={styleConfig}
              isAuthenticated={isAuthenticated}
              appUrl={appUrl}
            />
          )}

          {mode === "scan" && <QrScannerPanel />}

          {/* Bảng tùy biến thẩm mỹ Accordion (hiển thị ở các chế độ tạo mã) */}
          {mode !== "scan" && (
            <StyleAccordion
              style={styleConfig}
              onChange={setStyleConfig}
              isAuthenticated={isAuthenticated}
            />
          )}
        </div>

        {/* Cột phải (40% -> 5/12 cột, ghim sticky trên màn hình lớn) */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 min-w-0">
          <QrPreviewPanel
            payload={previewPayload}
            style={styleConfig}
            title={previewTitle}
            shortUrl={mode === "dynamic" ? dynamicShortUrl : undefined}
            isEmpty={isEmpty}
            logOnDownload={mode === "static"}
            category={staticCategory}
          />
        </div>
      </div>
    </div>
  );
}

