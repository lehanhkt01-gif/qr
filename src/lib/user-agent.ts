import { DeviceType } from "@prisma/client";

export interface ParsedUserAgent {
  deviceType: DeviceType;
  osName: string;
  browserName: string;
}

export function parseUserAgent(uaRaw: string | null): ParsedUserAgent {
  const ua = (uaRaw || "").toLowerCase();

  let deviceType: DeviceType = DeviceType.DESKTOP;
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = DeviceType.TABLET;
  } else if (
    /mobile|iphone|ipod|android|blackberry|opera mini|iemobile|zalo/i.test(ua)
  ) {
    deviceType = DeviceType.MOBILE;
  }

  let osName = "Khác";
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")) {
    osName = "iOS";
  } else if (ua.includes("android")) {
    osName = "Android";
  } else if (ua.includes("windows")) {
    osName = "Windows";
  } else if (ua.includes("mac os") || ua.includes("macintosh")) {
    osName = "macOS";
  } else if (ua.includes("linux")) {
    osName = "Linux";
  }

  let browserName = "Khác";
  if (ua.includes("zalo")) {
    browserName = "Zalo In-App";
  } else if (ua.includes("fbav") || ua.includes("fban")) {
    browserName = "Facebook In-App";
  } else if (ua.includes("edg/")) {
    browserName = "Edge";
  } else if (ua.includes("chrome") && !ua.includes("edg/")) {
    browserName = "Chrome";
  } else if (ua.includes("safari") && !ua.includes("chrome")) {
    browserName = "Safari";
  } else if (ua.includes("firefox")) {
    browserName = "Firefox";
  }

  return { deviceType, osName, browserName };
}

