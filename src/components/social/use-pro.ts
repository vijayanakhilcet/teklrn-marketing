"use client";

import { useEffect, useState } from "react";

export function usePro(): boolean {
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/social/entitlement", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (alive) setIsPro(Boolean(data.isPro));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return isPro;
}