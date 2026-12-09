import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest } from "next/server";

export const SSO_TX_COOKIE_NAME = "easup_sso_tx";
export const SSO_ID_TOKEN_COOKIE_NAME = "easup_sso_id_token";

export interface SsoConfig {
  enabled: boolean;
  providerName: string;
  issuerUrl: string;
  clientId: string;
  clientSecret: string;
  scopes: string;
}

export interface OidcMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint?: string;
  end_session_endpoint?: string;
  jwks_uri: string;
}

export interface SsoTxPayload {
  state: string;
  nonce: string;
  codeVerifier: string;
}

let cachedMetadata: { issuerUrl: string; data: OidcMetadata; expiresAt: number } | null =
  null;

export function getSsoConfig(): SsoConfig {
  const issuerUrl = (process.env.SSO_ISSUER_URL || "").trim().replace(/\/$/, "");
  const clientId = (process.env.SSO_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SSO_CLIENT_SECRET || "").trim();
  const flag = (process.env.SSO_ENABLED || "").trim().toLowerCase();

  const hasCredentials = Boolean(issuerUrl && clientId && clientSecret);
  const enabled = flag === "false" ? false : flag === "true" ? hasCredentials : hasCredentials;

  return {
    enabled,
    providerName: (process.env.SSO_PROVIDER_NAME || "Ea Súp Số SSO").trim(),
    issuerUrl,
    clientId,
    clientSecret,
    scopes: (process.env.SSO_SCOPES || "openid profile email").trim(),
  };
}

export async function getOidcMetadata(issuerUrl: string): Promise<OidcMetadata> {
  const now = Date.now();
  if (
    cachedMetadata &&
    cachedMetadata.issuerUrl === issuerUrl &&
    cachedMetadata.expiresAt > now
  ) {
    return cachedMetadata.data;
  }

  const discoveryUrl = issuerUrl.endsWith("/.well-known/openid-configuration")
    ? issuerUrl
    : `${issuerUrl}/.well-known/openid-configuration`;

  const res = await fetch(discoveryUrl, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Không thể tải OIDC discovery từ ${discoveryUrl}`);
  }

  const data = (await res.json()) as OidcMetadata;
  if (!data.authorization_endpoint || !data.token_endpoint || !data.jwks_uri) {
    throw new Error("OIDC discovery thiếu endpoint bắt buộc.");
  }

  cachedMetadata = {
    issuerUrl,
    data,
    expiresAt: now + 60 * 60 * 1000, // Cache 1 giờ
  };

  return data;
}

export function getPublicOrigin(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/$/, "");
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    "qr.easupso.com";
  return `${proto}://${host}`;
}

export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET chưa được cấu hình hợp lệ.");
  }
  return new TextEncoder().encode(secret);
}

export async function signSsoTxToken(payload: SsoTxPayload): Promise<string> {
  return new SignJWT({
    state: payload.state,
    nonce: payload.nonce,
    codeVerifier: payload.codeVerifier,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getSecretKey());
}

export async function verifySsoTxToken(
  token: string
): Promise<SsoTxPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.state !== "string" ||
      typeof payload.nonce !== "string" ||
      typeof payload.codeVerifier !== "string"
    ) {
      return null;
    }
    return {
      state: payload.state,
      nonce: payload.nonce,
      codeVerifier: payload.codeVerifier,
    };
  } catch {
    return null;
  }
}

