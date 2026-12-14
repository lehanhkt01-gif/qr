"use client";

import { useState } from "react";
import {
  FileSpreadsheet,
  Archive,
  Printer,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import Papa from "papaparse";
import { QrStyleConfig } from "@/lib/qr-types";
import {
  renderHighResPngBlob,
  renderSvgBlob,
  triggerBlobDownload,
} from "@/lib/qr-render";

interface BatchItem {
  label: string;
  target: string;
}

interface BatchGeneratorProps {
  styleConfig: QrStyleConfig;
  isAuthenticated: boolean;
  appUrl: string;
}

function parseLines(rawText: string): BatchItem[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const sep = line.includes("|") ? "|" : line.includes(",") ? "," : "\t";
      const parts = line.split(sep).map((p) => p.trim());
      if (parts.length >= 2) {
        return { label: parts[0] || `Ma-QR-${idx + 1}`, target: parts[1] };
      }
      return { label: `Ma-QR-${idx + 1}`, target: parts[0] };
    })
    .filter((item) => item.target.length > 0);
}

export function BatchGenerator({
  styleConfig,
  isAuthenticated,
  appUrl,
}: BatchGeneratorProps) {
  const [rawInput, setRawInput] = useState(
    "Hồ sơ thủ tục 01 | https://easupso.com/thu-tuc-01\nHồ sơ thủ tục 02 | https://easupso.com/thu-tuc-02\nNông sản Ea Súp | https://easupso.com/nong-san"
  );
  const [createAsDynamic, setCreateAsDynamic] = useState(false);
  const [exportFormat, setExportFormat] = useState<"png" | "svg">("png");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const items = parseLines(rawInput);

  function handleDownloadCsvTemplate() {
    const csv =
      "label,target\n" +
      "Lịch họp tuần 49,https://easupso.com/lich-hop\n" +
      "Sản phẩm OCOP,https://easupso.com/ocop\n";
    triggerBlobDownload(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
      "mau-tao-qr-hang-loat.csv"
    );
  }

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<string[]>(file, {
      complete: (results) => {
        const lines: string[] = [];
        for (let i = 0; i < results.data.length; i++) {
          const row = results.data[i];
          if (!row || row.length === 0) continue;
          const col1 = (row[0] || "").trim();
          const col2 = (row[1] || "").trim();
          if (
            i === 0 &&
            (col1.toLowerCase() === "label" || col1.toLowerCase() === "tên")
          ) {
            continue;
          }
          if (col1 && col2) lines.push(`${col1} | ${col2}`);
          else if (col1) lines.push(col1);
        }
        if (lines.length > 0) setRawInput(lines.join("\n"));
      },
    });
    e.target.value = "";
  }

  async function resolveBatchPayloads(): Promise<BatchItem[]> {
    if (!createAsDynamic || !isAuthenticated) {
      return items;
    }

    const resolved: BatchItem[] = [];
    for (let i = 0; i < items.length; i++) {
      setProgress(`Đang tạo QR Động ${i + 1}/${items.length}...`);
      const res = await fetch("/api/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: items[i].label,
          targetUrl: items[i].target,
          styleConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          `Dòng ${i + 1} (${items[i].label}): ${data.error || "Lỗi tạo QR Động"}`
        );
      }
      resolved.push({
        label: items[i].label,
        target: `${appUrl.replace(/\/$/, "")}/r/${data.item.slug}`,
      });
    }
    return resolved;
  }

  function recordBatchLogs(batchItems: BatchItem[], format: "zip" | "pdf") {
    if (createAsDynamic && isAuthenticated) return;
    if (batchItems.length === 0) return;
    fetch("/api/qr/generation-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        items: batchItems.map((it) => ({
          source: "BATCH",
          category: "BATCH",
          title: it.label,
          payload: it.target,
          format,
        })),
      }),
    }).catch(() => {});
  }

  async function handleExportZip() {
    if (items.length === 0) return;
    if (items.length > 100) {
      setError("Tối đa 100 mã QR mỗi lần xuất hàng loạt.");
      return;
    }
    setError("");
    setProcessing(true);

    try {
      const finalItems = await resolveBatchPayloads();
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      for (let i = 0; i < finalItems.length; i++) {
        setProgress(`Đang kết xuất ảnh ${i + 1}/${finalItems.length}...`);
        const safeName =
          finalItems[i].label
            .toLowerCase()
            .replace(/[^a-z0-9-_]+/gi, "-")
            .replace(/^-+|-+$/g, "") || `qr-${i + 1}`;

        if (exportFormat === "png") {
          const blob = await renderHighResPngBlob(
            finalItems[i].target,
            styleConfig,
            1024
          );
          zip.file(`${i + 1}-${safeName}.png`, blob);
        } else {
          const blob = await renderSvgBlob(
            finalItems[i].target,
            styleConfig,
            1024
          );
          zip.file(`${i + 1}-${safeName}.svg`, blob);
        }
      }

      setProgress("Đang nén tệp ZIP...");
      const zipBlob = await zip.generateAsync({ type: "blob" });
      triggerBlobDownload(zipBlob, `easup-qr-hang-loat-${exportFormat}.zip`);
      recordBatchLogs(finalItems, "zip");
      setProgress(`Đã xuất thành công ${finalItems.length} mã QR.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi khi xuất tệp ZIP.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleExportA4Pdf() {
    if (items.length === 0) return;
    if (items.length > 100) {
      setError("Tối đa 100 mã QR mỗi lần xuất PDF.");
      return;
    }
    setError("");
    setProcessing(true);

    try {
      const finalItems = await resolveBatchPayloads();
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      // Xếp lưới 3 cột x 4 hàng = 12 tem / trang A4 (210 x 297 mm)
      const cols = 3;
      const rows = 4;
      const perPage = cols * rows;
      const marginX = 12;
      const marginY = 14;
      const cellW = (210 - marginX * 2) / cols;
      const cellH = (297 - marginY * 2) / rows;
      const qrMm = 44;

      for (let i = 0; i < finalItems.length; i++) {
        if (i > 0 && i % perPage === 0) {
          doc.addPage();
        }
        setProgress(`Đang xếp tem PDF ${i + 1}/${finalItems.length}...`);
        const idxOnPage = i % perPage;
        const col = idxOnPage % cols;
        const row = Math.floor(idxOnPage / cols);

        const x = marginX + col * cellW;
        const y = marginY + row * cellH;

        const pngBlob = await renderHighResPngBlob(
          finalItems[i].target,
          styleConfig,
          600
        );
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(pngBlob);
        });

        // Viền cắt tem nét đứt nhẹ
        doc.setDrawColor(203, 213, 225);
        doc.rect(x + 2, y + 2, cellW - 4, cellH - 4);

        const qrX = x + (cellW - qrMm) / 2;
        const qrY = y + 5;
        const qrH = styleConfig.frameEnabled ? qrMm * 1.14 : qrMm;
        doc.addImage(dataUrl, "PNG", qrX, qrY, qrMm, qrH);

        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        const label = finalItems[i].label.slice(0, 32);
        doc.text(label, x + cellW / 2, y + cellH - 6, { align: "center" });
      }

      doc.save("easup-qr-in-nhan-a4.pdf");
      recordBatchLogs(finalItems, "pdf");
      setProgress(`Đã xuất PDF khổ A4 gồm ${finalItems.length} tem nhãn.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi khi xuất PDF.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Tạo mã QR hàng loạt (Tối đa 100 mã/lần)
          </h3>
          <p className="text-xs text-slate-500">
            Dán danh sách mỗi dòng theo cú pháp:{" "}
            <code className="px-1 py-0.5 bg-slate-100 rounded text-slate-700">
              Tên nhãn | Nội dung hoặc Link
            </code>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCsvTemplate}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-[#0F766E]" />
            Tải CSV mẫu
          </button>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F766E]" />
            Nhập CSV
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <textarea
        rows={6}
        value={rawInput}
        onChange={(e) => setRawInput(e.target.value)}
        placeholder="Tên nhãn 1 | https://easupso.com/1&#10;Tên nhãn 2 | https://easupso.com/2"
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
      />

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-medium text-slate-700">
          Đã nhận diện:{" "}
          <strong className="text-[#0F766E]">{items.length}</strong> mã QR
        </span>

        {isAuthenticated && (
          <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={createAsDynamic}
              onChange={(e) => setCreateAsDynamic(e.target.checked)}
              className="rounded border-slate-300 text-[#0F766E]"
            />
            Lưu toàn bộ thành QR Động (chỉ URL http/https)
          </label>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {progress && !error && (
        <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#0F766E] flex items-center gap-2">
          {processing ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{progress}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <div className="flex items-center gap-2">
          <select
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as "png" | "svg")}
            className="px-2.5 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
          >
            <option value="png">PNG</option>
            <option value="svg">SVG</option>
          </select>
          <button
            type="button"
            disabled={processing || items.length === 0}
            onClick={handleExportZip}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D9488] disabled:opacity-60 transition-colors"
          >
            <Archive className="w-4 h-4" />
            Tải gói .ZIP ({exportFormat.toUpperCase()})
          </button>
        </div>

        <button
          type="button"
          disabled={processing || items.length === 0}
          onClick={handleExportA4Pdf}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 transition-colors"
        >
          <Printer className="w-4 h-4 text-[#0F766E]" />
          Xuất PDF khổ A4 xếp lưới (12 tem/trang)
        </button>
      </div>
    </div>
  );
}

