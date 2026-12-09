import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createRemoteJWKSet, decodeJwt, jwtVerify } from "jose";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, signSessionToken } from "@/lib/auth";
import {
  SSO_ID_TOKEN_COOKIE_NAME,
  SSO_TX_COOKIE_NAME,
  getOidcMetadata,
  getPublicOrigin,
  getSsoConfig,
  verifySsoTxToken,
} from "@/lib/sso";

export const dynamic = "force-dynamic";

function sanitizeUsername(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/@.*/, "")
    .replace(/[^a-z0-9._-]/g, "_")
    .slice(0, 32);
  return cleaned.length >= 3 ? cleaned : `sso_${crypto.randomBytes(4).toString("hex")}`;
}

export async function GET(req: NextRequest) {
  const cfg = getSsoConfig();
  const origin = getPublicOrigin(req);

  if (!cfg.enabled) {
    return NextResponse.redirect(`${origin}/login?error=sso_not_configured`, 302);
  }

  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError || !code || !state) {
    return NextResponse.redirect(`${origin}/login?error=sso_denied`, 302);
  }

  const txToken = req.cookies.get(SSO_TX_COOKIE_NAME)?.value;
  const tx = txToken ? await verifySsoTxToken(txToken) : null;

  if (!tx || tx.state !== state) {
    return NextResponse.redirect(`${origin}/login?error=sso_state_invalid`, 302);
  }

  try {
    const metadata = await getOidcMetadata(cfg.issuerUrl);
    const redirectUri = `${origin}/api/auth/sso/callback`;

    const tokenRes = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code_verifier: tx.codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${origin}/login?error=sso_token_failed`, 302);
    }

    const tokenData = (await tokenRes.json()) as {
      id_token?: string;
      access_token?: string;
    };

    if (!tokenData.id_token) {
      return NextResponse.redirect(`${origin}/login?error=sso_missing_id_token`, 302);
    }

    const jwks = createRemoteJWKSet(new URL(metadata.jwks_uri));
    const { payload } = await jwtVerify(tokenData.id_token, jwks, {
      issuer: metadata.issuer,
      audience: cfg.clientId,
    });

    if (payload.nonce !== tx.nonce || !payload.sub) {
      return NextResponse.redirect(`${origin}/login?error=sso_nonce_invalid`, 302);
    }

    const sub = payload.sub;
    let claims: Record<string, unknown> = { ...payload };

    // Thử đọc thêm claims từ access_token (Keycloak thường đặt name/preferred_username/email trong access_token)
    if (tokenData.access_token) {
      try {
        const atClaims = decodeJwt(tokenData.access_token) as Record<string, unknown>;
        claims = { ...atClaims, ...claims };
      } catch {
        // access_token không phải JWT
      }
    }

    // Nếu vẫn thiếu name/email, gọi thêm userinfo_endpoint của Keycloak
    if (
      (!claims.name || !claims.email || !claims.preferred_username) &&
      metadata.userinfo_endpoint &&
      tokenData.access_token
    ) {
      try {
        const uiRes = await fetch(metadata.userinfo_endpoint, {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
          cache: "no-store",
        });
        if (uiRes.ok) {
          const uiData = (await uiRes.json()) as Record<string, unknown>;
          claims = { ...claims, ...uiData };
        }
      } catch {
        // Bỏ qua nếu userinfo_endpoint không khả dụng
      }
    }

    const email =
      typeof claims.email === "string" ? claims.email.trim().toLowerCase() : null;
    const preferredUsername =
      typeof claims.preferred_username === "string" &&
      claims.preferred_username.trim() !== sub
        ? claims.preferred_username.trim()
        : email || sub;

    const givenName =
      typeof claims.given_name === "string" ? claims.given_name.trim() : "";
    const familyName =
      typeof claims.family_name === "string" ? claims.family_name.trim() : "";
    const combinedName = [familyName, givenName].filter(Boolean).join(" ").trim();

    const rawName =
      typeof claims.name === "string" &&
      claims.name.trim().length > 0 &&
      claims.name.trim() !== sub
        ? claims.name.trim()
        : combinedName && combinedName !== sub
          ? combinedName
          : preferredUsername !== sub
            ? preferredUsername
            : email || "Cán bộ Ea Súp Số";

    const fullName = rawName.slice(0, 80);

    // Tìm tài khoản theo ssoSubject hoặc email
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { ssoSubject: sub },
          ...(email ? [{ email }] : []),
        ],
      },
    });

    if (user) {
      if (!user.isActive) {
        return NextResponse.redirect(`${origin}/login?error=account_locked`, 302);
      }
      const isCurrentNameUuid =
        user.fullName === sub ||
        user.fullName === user.username ||
        /^[0-9a-f]{8}-[0-9a-f-]{8,}$/i.test(user.fullName);

      const shouldUpdateName =
        fullName !== user.fullName &&
        (isCurrentNameUuid ||
          (user.fullName === "Cán bộ Ea Súp Số" &&
            fullName !== "Cán bộ Ea Súp Số"));

      if (!user.ssoSubject || (email && !user.email) || shouldUpdateName) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            ssoSubject: user.ssoSubject || sub,
            email: user.email || email,
            ...(shouldUpdateName ? { fullName } : {}),
          },
        });
      }
    } else {
      // Tự động cấp tài khoản EDITOR nếu chưa tồn tại
      let candidateUsername = sanitizeUsername(preferredUsername);
      const exists = await prisma.user.findUnique({
        where: { username: candidateUsername },
        select: { id: true },
      });
      if (exists) {
        candidateUsername = `${candidateUsername.slice(0, 24)}_${crypto
          .randomBytes(3)
          .toString("hex")}`;
      }

      user = await prisma.user.create({
        data: {
          username: candidateUsername,
          email,
          ssoSubject: sub,
          passwordHash: null,
          fullName,
          role: UserRole.EDITOR,
          isActive: true,
        },
      });
    }

    const sessionToken = await signSessionToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });

    await setSessionCookie(sessionToken);

    const response = NextResponse.redirect(`${origin}/dashboard`, 302);
    response.cookies.delete(SSO_TX_COOKIE_NAME);
    const isHttps = origin.startsWith("https://");
    response.cookies.set(SSO_ID_TOKEN_COOKIE_NAME, tokenData.id_token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.redirect(`${origin}/login?error=sso_failed`, 302);
  }
}

