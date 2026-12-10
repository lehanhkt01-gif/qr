"use client";

import type QRCodeStylingType from "qr-code-styling";
import type { Options } from "qr-code-styling";
import { QrStyleConfig } from "./qr-types";

export function buildQrStylingOptions(
  data: string,
  style: QrStyleConfig,
  size: number
): Options {
  const hasLogo = Boolean(style.logoUrl && style.logoUrl.trim().length > 0);
  // Bắt buộc khóa Error Correction Level = "H" (30%) khi gắn logo
  const ecLevel = hasLogo ? "H" : style.errorCorrectionLevel;

  const dotsColorOptions = style.useGradient
    ? {
        gradient: {
          type: "linear" as const,
          rotation: Math.PI / 4,
          colorStops: [
            { offset: 0, color: style.colorPrimary },
            { offset: 1, color: style.colorSecondary },
          ],
        },
      }
    : { color: style.colorPrimary };

  return {
    width: size,
    height: size,
    type: "svg",
    data: data || "https://qr.easupso.com",
    margin: Math.round(size * 0.04),
    qrOptions: {
      typeNumber: 0,
      mode: "Byte",
      errorCorrectionLevel: ecLevel,
    },
    image: hasLogo ? style.logoUrl : undefined,
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: style.logoSize,
      margin: Math.max(4, Math.round(size * 0.02)),
      crossOrigin: "anonymous",
    },
    dotsOptions: {
      type: style.dotsType,
      ...dotsColorOptions,
    },
    backgroundOptions: {
      color: style.backgroundColor,
    },
    cornersSquareOptions: {
      type: style.cornersSquareType,
      color: style.colorPrimary,
    },
    cornersDotOptions: {
      type: style.cornersDotType,
      color: style.colorPrimary,
    },
  };
}

async function resolveEmbeddableLogoUrl(logoUrl: string): Promise<string> {
  if (!logoUrl) return "";
  if (logoUrl.startsWith("data:")) return logoUrl;
  try {
    const res = await fetch(logoUrl, { cache: "no-store" });
    if (!res.ok) return "";
    const blob = await res.blob();
    if (!blob.size || (blob.type && !blob.type.startsWith("image/"))) {
      return "";
    }
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

export async function createQrInstance(
  data: string,
  style: QrStyleConfig,
  size: number,
  renderType: "svg" | "canvas" = "svg"
): Promise<QRCodeStylingType> {
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const embeddedLogo = style.logoUrl
    ? await resolveEmbeddableLogoUrl(style.logoUrl)
    : "";
  const opts = buildQrStylingOptions(
    data,
    { ...style, logoUrl: embeddedLogo },
    size
  );
  opts.type = renderType;
  return new QRCodeStyling(opts);
}

/**
 * Kết xuất QR kích thước 2048px (có kèm Khung & Nhãn CTA nếu bật) thành PNG Blob.
 */
export async function renderHighResPngBlob(
  data: string,
  style: QrStyleConfig,
  targetSize = 2048
): Promise<Blob> {
  const qrSize = style.frameEnabled ? Math.round(targetSize * 0.84) : targetSize;
  const qr = await createQrInstance(data, style, qrSize, "canvas");
  const rawBlob = await qr.getRawData("png");
  if (!(rawBlob instanceof Blob)) {
    throw new Error("Không thể tạo dữ liệu ảnh PNG.");
  }

  if (!style.frameEnabled) {
    return rawBlob;
  }

  // Vẽ khung viền & chữ CTA lên Canvas 2048px
  const imgUrl = URL.createObjectURL(rawBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = imgUrl;
    });

    const padding = Math.round(targetSize * 0.08);
    const footerHeight = Math.round(targetSize * 0.14);
    const canvasWidth = qrSize + padding * 2;
    const canvasHeight = qrSize + padding * 2 + footerHeight;

    const canvas = document.createElement("canvas");
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    // Nền trắng
    ctx.fillStyle = style.backgroundColor || "#FFFFFF";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Viền khung bo góc
    const borderWidth = Math.max(12, Math.round(targetSize * 0.012));
    ctx.strokeStyle = style.frameColor || "#0F766E";
    ctx.lineWidth = borderWidth;
    const radius = Math.round(targetSize * 0.04);
    ctx.beginPath();
    ctx.roundRect(
      borderWidth / 2,
      borderWidth / 2,
      canvasWidth - borderWidth,
      canvasHeight - borderWidth,
      radius
    );
    ctx.stroke();

    // Vẽ QR
    ctx.drawImage(img, padding, padding, qrSize, qrSize);

    // Dải nhãn CTA phía dưới
    const ctaY = padding + qrSize + Math.round(padding * 0.2);
    const ctaH = footerHeight + Math.round(padding * 0.6);
    ctx.fillStyle = style.frameColor || "#0F766E";
    ctx.beginPath();
    ctx.roundRect(
      padding,
      ctaY,
      qrSize,
      ctaH,
      Math.round(targetSize * 0.02)
    );
    ctx.fill();

    // Chữ CTA
    ctx.fillStyle = "#FFFFFF";
    const fontSize = Math.round(targetSize * 0.042);
    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const labelText = (style.frameText || "Quét để xem chi tiết").slice(0, 48);
    ctx.fillText(labelText, canvasWidth / 2, ctaY + ctaH / 2);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error("Lỗi xuất PNG."));
      }, "image/png");
    });
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export async function renderSvgBlob(
  data: string,
  style: QrStyleConfig,
  size = 1024
): Promise<Blob> {
  const qr = await createQrInstance(data, style, size, "svg");
  const rawBlob = await qr.getRawData("svg");
  if (!(rawBlob instanceof Blob)) {
    throw new Error("Không thể tạo dữ liệu SVG.");
  }
  return rawBlob;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

