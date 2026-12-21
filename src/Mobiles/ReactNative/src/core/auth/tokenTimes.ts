import { toByteArray } from "base64-js";

// Display metadata only. The identity provider can also issue opaque tokens.
function dates(token?: string, expiresAt?: number) {
  let issuedAt: number | undefined;
  const parts = token?.split(".");
  if (parts?.length === 3) {
    try {
      const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const bytes = toByteArray(payload.padEnd(Math.ceil(payload.length / 4) * 4, "="));
      const claims = JSON.parse(new TextDecoder().decode(bytes));
      issuedAt = milliseconds(claims.iat);
      expiresAt = milliseconds(claims.exp) ?? expiresAt;
    } catch {
      // Unreadable claims leave the provider's expiry intact.
    }
  }
  return { issuedAt, expiresAt };
}

function milliseconds(seconds?: number) {
  if (typeof seconds === "number" && Number.isFinite(new Date(seconds * 1000).getTime())) {
    return seconds * 1000;
  }
  return undefined;
}

export function tokenTimes(access?: string, refresh?: string, expiresAt?: number) {
  return { access: dates(access, expiresAt), refresh: refresh ? dates(refresh) : null };
}
