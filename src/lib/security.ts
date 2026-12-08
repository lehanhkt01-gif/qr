import crypto from "crypto";

const RESERVED_SLUGS = new Set([
  "api",
  "login",
  "dashboard",
  "r",
  "_next",
  "logos",
  "uploads",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

/**
 * Kiểm tra URL đích hợp lệ (chống Open Redirect & XSS javascript:/data:/vbscript:).
 */
export function validateSafeHttpUrl(rawUrl: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: "Đường dẫn đích không được để trống." };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: "Đường dẫn đích vượt quá 2048 ký tự." };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        error: "Chỉ chấp nhận đường dẫn bắt đầu bằng http:// hoặc https://.",
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: "Đường dẫn URL không đúng định dạng." };
  }
}

/**
 * Kiểm tra tính hợp lệ của slug cho QR Động.
 */
export function validateSlug(slug: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  const normalized = slug.trim().toLowerCase();
  if (normalized.length < 2 || normalized.length > 64) {
    return { valid: false, error: "Mã rút gọn (slug) phải từ 2 đến 64 ký tự." };
  }
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(normalized)) {
    return {
      valid: false,
      error:
        "Mã rút gọn chỉ gồm chữ thường không dấu (a-z), số (0-9) và dấu gạch ngang (-).",
    };
  }
  if (normalized.includes("--")) {
    return { valid: false, error: "Mã rút gọn không được chứa hai dấu gạch ngang liên tiếp." };
  }
  if (RESERVED_SLUGS.has(normalized)) {
    return { valid: false, error: "Mã rút gọn này trùng với đường dẫn hệ thống." };
  }
  return { valid: true, normalized };
}

/**
 * Sinh mã slug ngẫu nhiên an toàn, dễ đọc (loại bỏ ký tự dễ nhầm lẫn 0/o, 1/l/i).
 */
export function generateRandomSlug(length = 6): string {
  const alphabet = "23456789abcdefghjkmnpqrstuvwxyz";
  const bytes = crypto.randomBytes(length);
  let result = "";
  for (let i = 0; i < length; i++) {
    result += alphabet[bytes[i] % alphabet.length];
  }
  return result;
}

/**
 * Kiểm tra file ảnh logo upload (PNG hoặc SVG <= 500KB) và chặn SVG chứa script XSS.
 */
export function validateLogoUpload(
  buffer: Buffer,
  mimeType: string
): { valid: boolean; ext?: "png" | "svg"; error?: string } {
  const MAX_SIZE = 500 * 1024; // 500KB
  if (buffer.byteLength === 0) {
    return { valid: false, error: "Tệp logo rỗng." };
  }
  if (buffer.byteLength > MAX_SIZE) {
    return { valid: false, error: "Dung lượng logo tối đa là 500KB." };
  }

  if (mimeType === "image/png") {
    const isPngMagic =
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    if (!isPngMagic) {
      return { valid: false, error: "Tệp PNG không hợp lệ." };
    }
    return { valid: true, ext: "png" };
  }

  if (mimeType === "image/svg+xml") {
    const text = buffer.toString("utf8");
    const lower = text.toLowerCase();
    if (!lower.includes("<svg")) {
      return { valid: false, error: "Tệp SVG không hợp lệ." };
    }
    const dangerousPatterns = [
      /<script[\s>]/i,
      /\bon[a-z]+\s*=/i,
      /javascript:/i,
      /<foreignobject[\s>]/i,
      /<iframe[\s>]/i,
    ];
    for (const pattern of dangerousPatterns) {
      if (pattern.test(text)) {
        return {
          valid: false,
          error: "Tệp SVG chứa mã kịch bản không an toàn và đã bị từ chối.",
        };
      }
    }
    return { valid: true, ext: "svg" };
  }

  return { valid: false, error: "Chỉ hỗ trợ định dạng PNG hoặc SVG." };
}

