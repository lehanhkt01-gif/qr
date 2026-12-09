import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  SSO_TX_COOKIE_NAME,
  generatePkcePair,
  getOidcMetadata,
  getPublicOrigin,
  getSsoConfig,
  signSsoTxToken,
} from "@/lib/sso";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cfg = getSsoConfig();
  const origin = getPublicOrigin(req);

  if (!cfg.enabled) {
    return NextResponse.redirect(`${origin}/login?error=sso_not_configured`, 302);
  }

  try {
    const metadata = await getOidcMetadata(cfg.issuerUrl);
    const state = crypto.randomBytes(24).toString("hex");
    const nonce = crypto.randomBytes(24).toString("hex");
    const { codeVerifier, codeChallenge } = generatePkcePair();

    const txToken = await signSsoTxToken({ state, nonce, codeVerifier });
    const redirectUri = `${origin}/api/auth/sso/callback`;

    const authUrl = new URL(metadata.authorization_endpoint);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", cfg.clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("scope", cfg.scopes);
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("nonce", nonce);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");

    const response = NextResponse.redirect(authUrl.toString(), 302);
    const isHttps = origin.startsWith("https://");
    response.cookies.set(SSO_TX_COOKIE_NAME, txToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && isHttps,
      path: "/",
      maxAge: 60 * 10,
    });

    return response;
  } catch {
    return NextResponse.redirect(`${origin}/login?error=sso_discovery_failed`, 302);
  }
}
