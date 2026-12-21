import { loadEngagement, saveEngagement } from "@/components/social/engagement";

export const REFERRAL_COOKIE = "teklrn_ref";
const CLAIMED_KEY = "teklrn_ref_claimed";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidRef(code: string | null | undefined): code is string {
  return Boolean(code && UUID_RE.test(code));
}

export function captureReferral(code: string | null | undefined): void {
  if (!isValidRef(code)) return;
  if (typeof document === "undefined") return;
  document.cookie = `${REFERRAL_COOKIE}=${encodeURIComponent(code)}; path=/; max-age=${60 * 60 * 24 * 90}; SameSite=Lax`;
}

export function readReferralCode(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)teklrn_ref=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function clearReferralCode(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${REFERRAL_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

export function hasClaimed(): boolean {
  if (typeof window === "undefined") return false;
  return window.sessionStorage.getItem(CLAIMED_KEY) === "1";
}

export function markClaimed(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(CLAIMED_KEY, "1");
}

export async function claimReferral(code: string): Promise<boolean> {
  try {
    const res = await fetch("/api/social/referral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    if (data?.xpBonus) {
      const state = loadEngagement();
      saveEngagement({ ...state, xp: state.xp + data.xpBonus });
    }
    return Boolean(data?.success);
  } catch {
    return false;
  }
}