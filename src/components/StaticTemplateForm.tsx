"use client";

import { useState, useEffect } from "react";
import {
  Link2,
  FileText,
  Wifi,
  Contact,
  MapPin,
  PhoneCall,
} from "lucide-react";
import {
  buildContactPayload,
  buildGeoPayload,
  buildVCardPayload,
  buildWifiPayload,
  ContactInput,
  extractCoordsFromMapsUrl,
  GeoInput,
  StaticTemplateKind,
  VCardInput,
  WifiInput,
} from "@/lib/qr-types";

interface StaticTemplateFormProps {
  onPayloadChange: (
    payload: string,
    titleHint: string,
    category?: StaticTemplateKind
  ) => void;
}

const TEMPLATES: {
  id: StaticTemplateKind;
  label: string;
  icon: typeof Link2;
}[] = [
  { id: "URL", label: "Đường dẫn", icon: Link2 },
  { id: "TEXT", label: "Văn bản", icon: FileText },
  { id: "WIFI", label: "Wi-Fi", icon: Wifi },
  { id: "VCARD", label: "Danh thiếp", icon: Contact },
  { id: "GEO", label: "Vị trí GPS", icon: MapPin },
  { id: "CONTACT", label: "Gọi / Email", icon: PhoneCall },
];

export function StaticTemplateForm({
  onPayloadChange,
}: StaticTemplateFormProps) {
  const [kind, setKind] = useState<StaticTemplateKind>("URL");

  const [urlValue, setUrlValue] = useState("https://easupso.com");
  const [textValue, setTextValue] = useState("");
  const [wifi, setWifi] = useState<WifiInput>({
    ssid: "",
    password: "",
    encryption: "WPA",
    hidden: false,
  });
  const [vcard, setVcard] = useState<VCardInput>({
    fullName: "",
    title: "",
    organization: "",
    phone: "",
    email: "",
    address: "",
    website: "",
  });
  const [geo, setGeo] = useState<GeoInput>({
    latitude: "",
    longitude: "",
    mapsUrl: "",
  });
  const [contact, setContact] = useState<ContactInput>({
    mode: "TEL",
    recipient: "",
    subject: "",
    body: "",
  });

  useEffect(() => {
    if (kind === "URL") {
      onPayloadChange(urlValue.trim(), "qr-link", "URL");
    } else if (kind === "TEXT") {
      onPayloadChange(textValue, "qr-van-ban", "TEXT");
    } else if (kind === "WIFI") {
      onPayloadChange(
        wifi.ssid.trim() ? buildWifiPayload(wifi) : "",
        `wifi-${wifi.ssid || "easup"}`,
        "WIFI"
      );
    } else if (kind === "VCARD") {
      onPayloadChange(
        vcard.fullName.trim() ? buildVCardPayload(vcard) : "",
        `danh-thiep-${vcard.fullName || "easup"}`,
        "VCARD"
      );
    } else if (kind === "GEO") {
      onPayloadChange(buildGeoPayload(geo), "vi-tri-gps", "GEO");
    } else if (kind === "CONTACT") {
      onPayloadChange(buildContactPayload(contact), "lien-he-nhanh", "CONTACT");
    }
  }, [kind, urlValue, textValue, wifi, vcard, geo, contact, onPayloadChange]);

  function handleMapsPaste(val: string) {
    const coords = extractCoordsFromMapsUrl(val);
    if (coords) {
      setGeo({ mapsUrl: val, latitude: coords.lat, longitude: coords.lng });
    } else {
      setGeo({ ...geo, mapsUrl: val });
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
      <div>
        <span className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2.5">
          Chọn mẫu nội dung QR Tĩnh
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            const active = kind === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setKind(tpl.id)}
                className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                  active
                    ? "border-[#0F766E] bg-teal-50 text-[#0F766E]"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full">{tpl.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form chi tiết theo mẫu */}
      {kind === "URL" && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Đường dẫn trang web (URL)
          </label>
          <input
            type="url"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            placeholder="https://easupso.com/tai-lieu"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          />
        </div>
      )}

      {kind === "TEXT" && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Nội dung văn bản / Thông báo
          </label>
          <textarea
            rows={4}
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            placeholder="Nhập thông báo, mã số, hoặc đoạn văn bản..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          />
        </div>
      )}

      {kind === "WIFI" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tên mạng Wi-Fi (SSID) *
            </label>
            <input
              type="text"
              value={wifi.ssid}
              onChange={(e) => setWifi({ ...wifi, ssid: e.target.value })}
              placeholder="UBND_EaSup_Guest"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Chuẩn bảo mật
            </label>
            <select
              value={wifi.encryption}
              onChange={(e) =>
                setWifi({
                  ...wifi,
                  encryption: e.target.value as WifiInput["encryption"],
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="WPA">WPA / WPA2 / WPA3</option>
              <option value="WEP">WEP</option>
              <option value="nopass">Không mật khẩu</option>
            </select>
          </div>
          {wifi.encryption !== "nopass" && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mật khẩu Wi-Fi
              </label>
              <input
                type="text"
                value={wifi.password}
                onChange={(e) => setWifi({ ...wifi, password: e.target.value })}
                placeholder="Nhập mật khẩu Wi-Fi..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          )}
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={wifi.hidden}
                onChange={(e) => setWifi({ ...wifi, hidden: e.target.checked })}
                className="rounded border-slate-300 text-[#0F766E]"
              />
              Mạng Wi-Fi ẩn (Hidden SSID)
            </label>
          </div>
        </div>
      )}

      {kind === "VCARD" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Họ và tên *
            </label>
            <input
              type="text"
              value={vcard.fullName}
              onChange={(e) => setVcard({ ...vcard, fullName: e.target.value })}
              placeholder="Nguyễn Văn A"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Chức vụ
            </label>
            <input
              type="text"
              value={vcard.title}
              onChange={(e) => setVcard({ ...vcard, title: e.target.value })}
              placeholder="Chuyên viên CNTT"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cơ quan / Đơn vị
            </label>
            <input
              type="text"
              value={vcard.organization}
              onChange={(e) =>
                setVcard({ ...vcard, organization: e.target.value })
              }
              placeholder="UBND xã Ea Súp"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Số điện thoại
            </label>
            <input
              type="tel"
              value={vcard.phone}
              onChange={(e) => setVcard({ ...vcard, phone: e.target.value })}
              placeholder="0912 345 678"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              type="email"
              value={vcard.email}
              onChange={(e) => setVcard({ ...vcard, email: e.target.value })}
              placeholder="canbo@easupso.com"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Địa chỉ
            </label>
            <input
              type="text"
              value={vcard.address}
              onChange={(e) => setVcard({ ...vcard, address: e.target.value })}
              placeholder="Xã Ea Súp, tỉnh Đắk Lắk"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>
      )}

      {kind === "GEO" && (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Dán link Google Maps (Tự động tách tọa độ)
            </label>
            <input
              type="url"
              value={geo.mapsUrl}
              onChange={(e) => handleMapsPaste(e.target.value)}
              placeholder="https://www.google.com/maps/@13.0765,107.8821,15z"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vĩ độ (Latitude)
              </label>
              <input
                type="text"
                value={geo.latitude}
                onChange={(e) => setGeo({ ...geo, latitude: e.target.value })}
                placeholder="13.0765"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kinh độ (Longitude)
              </label>
              <input
                type="text"
                value={geo.longitude}
                onChange={(e) => setGeo({ ...geo, longitude: e.target.value })}
                placeholder="107.8821"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {kind === "CONTACT" && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(["TEL", "SMS", "EMAIL"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setContact({ ...contact, mode: m })}
                className={`py-2 rounded-lg border text-xs font-semibold ${
                  contact.mode === m
                    ? "border-[#0F766E] bg-teal-50 text-[#0F766E]"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {m === "TEL" ? "Gọi điện" : m === "SMS" ? "Nhắn SMS" : "Gửi Email"}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {contact.mode === "EMAIL" ? "Địa chỉ Email" : "Số điện thoại"}
            </label>
            <input
              type={contact.mode === "EMAIL" ? "email" : "tel"}
              value={contact.recipient}
              onChange={(e) =>
                setContact({ ...contact, recipient: e.target.value })
              }
              placeholder={
                contact.mode === "EMAIL" ? "hotro@easupso.com" : "02623888999"
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          {contact.mode === "EMAIL" && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tiêu đề Email
              </label>
              <input
                type="text"
                value={contact.subject}
                onChange={(e) =>
                  setContact({ ...contact, subject: e.target.value })
                }
                placeholder="Tiêu đề thư..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          )}

          {contact.mode !== "TEL" && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nội dung soạn sẵn
              </label>
              <textarea
                rows={2}
                value={contact.body}
                onChange={(e) =>
                  setContact({ ...contact, body: e.target.value })
                }
                placeholder="Nội dung tin nhắn..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

