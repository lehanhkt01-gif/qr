import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearSessionCookie } from "@/lib/auth";
import {
  SSO_ID_TOKEN_COOKIE_NAME,
  getOidcMetadata,
  getPublicOrigin,
  getSsoConfig,
} from "@/lib/sso";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const idToken = cookieStore.get(SSO_ID_TOKEN_COOKIE_NAME)?.value;

  await clearSessionCookie();
  cookieStore.delete(SSO_ID_TOKEN_COOKIE_NAME);

  let logoutUrl: string | null = null;
  const cfg = getSsoConfig();

  if (cfg.enabled && idToken) {
    try {
      const metadata = await getOidcMetadata(cfg.issuerUrl);
      if (metadata.end_session_endpoint) {
        const origin = getPublicOrigin(req);
        const endSession = new URL(metadata.end_session_endpoint);
        endSession.searchParams.set("id_token_hint", idToken);
        endSession.searchParams.set("post_logout_redirect_uri", origin);
        logoutUrl = endSession.toString();
      }
    } catch {
      // Nếu không lấy được metadata từ Keycloak vẫn cho đăng xuất nội bộ thành công
    }
  }

  return NextResponse.json({ success: true, logoutUrl });
}
