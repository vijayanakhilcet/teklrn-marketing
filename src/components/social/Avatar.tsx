"use client";

import { type Persona, type BrandPoster } from "@/app/social/data";
import { useState } from "react";

export default function Avatar({
  persona,
  size = 48,
}: {
  persona: Persona | BrandPoster;
  size?: number;
}) {
  const isBrandPoster = "logo" in persona && !!persona.logo;
  const logo = isBrandPoster ? persona.logo : null;
  const [logoError, setLogoError] = useState(false);
  const initials = (persona.name ?? "")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (logo && !logoError) {
    return (
        <img
          src={logo}
          alt={persona.name}
          className="rounded-full shrink-0"
          style={{ width: size, height: size }}
          aria-hidden="true"
          onError={() => setLogoError(true)}
          loading="lazy"
          decoding="async"
        />
    );
  }

  return (
    <div
      className="rounded-full flex items-center justify-center text-white font-semibold shrink-0 select-none"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `linear-gradient(135deg, ${persona.from}, ${persona.to})`,
      }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}