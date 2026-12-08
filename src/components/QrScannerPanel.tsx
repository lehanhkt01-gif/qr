"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Upload,
  Copy,
  Check,
  ExternalLink,
  ScanLine,
} from "lucide-react";

export function QrScannerPanel() {
  const scannerRef = useRef<unknown>(null);
  const [scanning, setScanning] = useState(false);
  const [decodedText, setDecodedText] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function stopCamera() {
    const instance = scannerRef.current as {
      stop?: () => Promise<void>;
      clear?: () => void;
    } | null;
    if (instance?.stop) {
      await instance.stop().catch(() => {});
      instance.clear?.();
    }
    scannerRef.current = null;
    setScanning(false);
  }

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  async function startCamera() {
    setError("");
    setDecodedText("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5Qr = new Html5Qrcode("qr-reader-region");
      scannerRef.current = html5Qr;
      setScanning(true);

      await html5Qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded) => {
          setDecodedText(decoded);
          stopCamera();
        },
        () => {}
      );
    } catch {
      setError(
        "Không thể bật Camera. Vui lòng cấp quyền truy cập Camera hoặc thử tải ảnh QR lên."
      );
      setScanning(false);
    }
  }

  async function handleFileScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setDecodedText("");
    await stopCamera();

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5Qr = new Html5Qrcode("qr-file-region");
      const result = await html5Qr.scanFile(file, true);
      setDecodedText(result);
      html5Qr.clear();
    } catch {
      setError("Không nhận diện được mã QR trong ảnh này. Hãy thử ảnh rõ nét hơn.");
    }
    e.target.value = "";
  }

  const isSafeUrl = /^https?:\/\//i.test(decodedText.trim());

  async function handleCopy() {
    if (!decodedText) return;
    await navigator.clipboard.writeText(decodedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ScanLine className="w-4 h-4 text-[#0F766E]" />
            Quét & Kiểm tra độ nhạy mã QR
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Dùng Camera thiết bị hoặc tải ảnh QR vừa xuất để kiểm tra nội dung giải mã trước khi in ấn.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        {!scanning ? (
          <button
            type="button"
            onClick={startCamera}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D9488] transition-colors"
          >
            <Camera className="w-4 h-4" />
            Bật Camera quét QR
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors"
          >
            <CameraOff className="w-4 h-4" />
            Tắt Camera
          </button>
        )}

        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer transition-colors">
          <Upload className="w-4 h-4 text-[#0F766E]" />
          Tải ảnh QR để kiểm tra
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleFileScan}
            className="hidden"
          />
        </label>
      </div>

      <div
        id="qr-reader-region"
        className={`rounded-xl overflow-hidden border border-slate-200 bg-slate-900 ${
          scanning ? "min-h-[260px]" : "hidden"
        }`}
      />
      <div id="qr-file-region" className="hidden" />

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {decodedText && (
        <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-2.5">
          <span className="block text-xs font-semibold text-[#0F766E]">
            Kết quả giải mã thành công:
          </span>
          <p className="text-sm font-mono text-slate-900 break-all bg-white p-3 rounded-lg border border-teal-100">
            {decodedText}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-xs font-semibold text-[#0F766E] hover:bg-teal-100/50"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Đã sao chép
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Sao chép nội dung
                </>
              )}
            </button>

            {isSafeUrl && (
              <a
                href={decodedText.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D9488]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Mở liên kết
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

