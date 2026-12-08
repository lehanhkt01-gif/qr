import { z } from "zod";

export type DotsType =
  | "square"
  | "dots"
  | "rounded"
  | "extra-rounded"
  | "classy"
  | "classy-rounded";

export type CornerSquareType = "square" | "dot" | "extra-rounded";
export type CornerDotType = "square" | "dot";
export type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export interface QrStyleConfig {
  dotsType: DotsType;
  cornersSquareType: CornerSquareType;
  cornersDotType: CornerDotType;
  colorPrimary: string;
  colorSecondary: string;
  useGradient: boolean;
  backgroundColor: string;
  logoUrl: string;
  logoSize: number; // 0.2 -> 0.4
  frameEnabled: boolean;
  frameText: string;
  frameColor: string;
  errorCorrectionLevel: ErrorCorrectionLevel;
}

export const DEFAULT_QR_STYLE: QrStyleConfig = {
  dotsType: "rounded",
  cornersSquareType: "extra-rounded",
  cornersDotType: "dot",
  colorPrimary: "#0F766E",
  colorSecondary: "#059669",
  useGradient: false,
  backgroundColor: "#FFFFFF",
  logoUrl: "",
  logoSize: 0.3,
  frameEnabled: false,
  frameText: "Quét để xem chi tiết",
  frameColor: "#0F766E",
  errorCorrectionLevel: "M",
};

export const qrStyleSchema = z.object({
  dotsType: z
    .enum(["square", "dots", "rounded", "extra-rounded", "classy", "classy-rounded"])
    .default("rounded"),
  cornersSquareType: z
    .enum(["square", "dot", "extra-rounded"])
    .default("extra-rounded"),
  cornersDotType: z.enum(["square", "dot"]).default("dot"),
  colorPrimary: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#0F766E"),
  colorSecondary: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#059669"),
  useGradient: z.boolean().default(false),
  backgroundColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#FFFFFF"),
  logoUrl: z.string().max(500).default(""),
  logoSize: z.number().min(0.15).max(0.45).default(0.3),
  frameEnabled: z.boolean().default(false),
  frameText: z.string().max(60).default("Quét để xem chi tiết"),
  frameColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#0F766E"),
  errorCorrectionLevel: z.enum(["L", "M", "Q", "H"]).default("M"),
});

export type StaticTemplateKind =
  | "URL"
  | "TEXT"
  | "WIFI"
  | "VCARD"
  | "GEO"
  | "CONTACT";

export interface WifiInput {
  ssid: string;
  password: string;
  encryption: "WPA" | "WEP" | "nopass";
  hidden: boolean;
}

export interface VCardInput {
  fullName: string;
  title: string;
  organization: string;
  phone: string;
  email: string;
  address: string;
  website: string;
}

export interface GeoInput {
  latitude: string;
  longitude: string;
  mapsUrl: string;
}

export interface ContactInput {
  mode: "TEL" | "EMAIL" | "SMS";
  recipient: string;
  subject: string;
  body: string;
}

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, "\\$1");
}

export function buildWifiPayload(wifi: WifiInput): string {
  const t = wifi.encryption;
  const s = escapeWifiField(wifi.ssid.trim());
  const p = t === "nopass" ? "" : escapeWifiField(wifi.password);
  const h = wifi.hidden ? "H:true;" : "";
  return `WIFI:T:${t};S:${s};P:${p};${h};`;
}

export function buildVCardPayload(v: VCardInput): string {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${v.fullName.trim()}`,
    `N:${v.fullName.trim()};;;;`,
  ];
  if (v.organization.trim()) lines.push(`ORG:${v.organization.trim()}`);
  if (v.title.trim()) lines.push(`TITLE:${v.title.trim()}`);
  if (v.phone.trim()) lines.push(`TEL;TYPE=WORK,VOICE:${v.phone.trim()}`);
  if (v.email.trim()) lines.push(`EMAIL:${v.email.trim()}`);
  if (v.address.trim()) lines.push(`ADR;TYPE=WORK:;;${v.address.trim()};;;;`);
  if (v.website.trim()) lines.push(`URL:${v.website.trim()}`);
  lines.push("END:VCARD");
  return lines.join("\n");
}

export function extractCoordsFromMapsUrl(url: string): { lat: string; lng: string } | null {
  // Hỗ trợ dạng @13.0765,107.8821 hoặc ?q=13.0765,107.8821
  const matchAt = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (matchAt) return { lat: matchAt[1], lng: matchAt[2] };
  const matchQ = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (matchQ) return { lat: matchQ[1], lng: matchQ[2] };
  return null;
}

export function buildGeoPayload(geo: GeoInput): string {
  const lat = geo.latitude.trim();
  const lng = geo.longitude.trim();
  if (!lat || !lng) return "";
  return `geo:${lat},${lng}`;
}

export function buildContactPayload(c: ContactInput): string {
  const target = c.recipient.trim();
  if (!target) return "";
  if (c.mode === "TEL") return `tel:${target}`;
  if (c.mode === "EMAIL") {
    const params = new URLSearchParams();
    if (c.subject.trim()) params.set("subject", c.subject.trim());
    if (c.body.trim()) params.set("body", c.body.trim());
    const qs = params.toString();
    return qs ? `mailto:${target}?${qs}` : `mailto:${target}`;
  }
  const body = c.body.trim();
  return body ? `smsto:${target}:${body}` : `smsto:${target}`;
}

