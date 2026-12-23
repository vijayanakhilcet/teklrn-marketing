import { ImageResponse } from "next/og";
import { fetchProfileByUsername } from "@/lib/social-public";

export const alt = "Teklrn Social profile";
export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: { username: string };
}) {
  const profile = await fetchProfileByUsername(params.username);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0b0b0d",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: "#3b82f6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            T
          </div>
          <div style={{ color: "#fff", fontSize: 30, fontWeight: 700, letterSpacing: 2 }}>
            TEKLRN SOCIAL
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ color: "#9ca3af", fontSize: 26 }}>PROFILE</div>
          <div style={{ color: "#fff", fontSize: 64, fontWeight: 800 }}>
            {profile?.name ?? "Teklrn user"}
          </div>
          <div style={{ color: "#d1d5db", fontSize: 32 }}>
            @{profile?.username ?? "handle"}
            {profile?.interests?.length ? ` · ${profile.interests.slice(0, 3).join(", ")}` : ""}
          </div>
        </div>

        <div style={{ color: "#9ca3af", fontSize: 24 }}>teklrn.com/social</div>
      </div>
    ),
    size,
  );
}