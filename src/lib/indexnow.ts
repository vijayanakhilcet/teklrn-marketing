import { createSign } from "node:crypto";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://teklrn.com").replace(/\/+$/, "");

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export async function pingIndexNow(urls: string[]): Promise<boolean> {
  const key = process.env.INDEXNOW_API_KEY;
  if (!key || urls.length === 0) return false;

  const payload = {
    host: new URL(SITE_URL).host,
    key,
    keyLocation: `${SITE_URL}/api/indexnow/key`,
    urlList: urls.slice(0, 100),
  };

  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
    });
    return res.ok || res.status === 202 || res.status === 204;
  } catch (err) {
    console.error("IndexNow ping failed:", err);
    return false;
  }
}

type ServiceAccount = {
  client_email: string;
  private_key: string;
  token_uri?: string;
};

async function googleAccessToken(): Promise<string | null> {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;

  try {
    const account = JSON.parse(raw) as ServiceAccount;
    const now = Math.floor(Date.now() / 1000);
    const header = { alg: "RS256", typ: "JWT", kid: account.private_key ? undefined : undefined };
    const claims = {
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/indexing",
      aud: account.token_uri || "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    };
    const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
    const signer = createSign("RSA-SHA256");
    signer.update(signingInput);
    const signature = signer.sign(account.private_key).toString("base64url");
    const jwt = `${signingInput}.${signature}`;

    const res = await fetch(claims.aud, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
    });
    if (!res.ok) {
      console.error("Google token error:", res.status);
      return null;
    }
    const data = (await res.json()) as { access_token?: string };
    return data.access_token ?? null;
  } catch (err) {
    console.error("Google Indexing auth failed:", err);
    return null;
  }
}

export async function pingGoogleIndexing(urls: string[]): Promise<number> {
  const token = await googleAccessToken();
  if (!token || urls.length === 0) return 0;

  let ok = 0;
  for (const url of urls.slice(0, 100)) {
    try {
      const res = await fetch(
        `https://indexing.googleapis.com/v3/urlNotificationKeys?url=${encodeURIComponent(url)}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      if (res.ok) ok += 1;
    } catch (err) {
      console.error("Google Indexing ping failed:", err);
    }
  }
  return ok;
}

export async function notifySearchEngines(urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  await pingIndexNow(urls);
  await pingGoogleIndexing(urls);
}