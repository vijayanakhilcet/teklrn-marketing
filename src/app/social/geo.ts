import type { Geo } from "@/app/social/data";

type BigData = {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
};

type IpWho = {
  success?: boolean;
  city?: string;
  region?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
};

// Browser Geolocation API (most accurate, needs user permission).
function browserGeo(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Geolocation is not supported by this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      reject,
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  });
}

// Reverse-geocode coordinates to a city/region via a free, key-less endpoint.
async function reverse(lat: number, lon: number): Promise<Partial<Geo>> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    if (res.ok) {
      const d = (await res.json()) as BigData;
      return {
        city: d.city || d.locality || d.principalSubdivision || "",
        region: d.principalSubdivision || "",
        country: d.countryName || "",
      };
    }
  } catch {
    // best-effort
  }
  return {};
}

// IP-based fallback (works even when the user denies device location).
async function ipGeo(): Promise<Partial<Geo>> {
  try {
    const res = await fetch("https://ipwho.is/");
    if (res.ok) {
      const d = (await res.json()) as IpWho;
      if (d.success !== false) {
        return {
          city: d.city || "",
          region: d.region || "",
          country: d.country || "",
          lat: d.latitude,
          lon: d.longitude,
        };
      }
    }
  } catch {
    // best-effort
  }
  return {};
}

// Capture the user's location: prefer device geolocation, fall back to IP.
// Never throws for permission/network issues unless every method fails.
export async function captureLocation(): Promise<Geo> {
  try {
    const { lat, lon } = await browserGeo();
    const place = await reverse(lat, lon);
    return { lat, lon, city: "", region: "", country: "", ...place };
  } catch {
    const place = await ipGeo();
    if (place.city || place.lat != null) {
      return { lat: 0, lon: 0, city: "", region: "", country: "", ...place };
    }
    throw new Error("Could not detect your location. You can set it manually later.");
  }
}