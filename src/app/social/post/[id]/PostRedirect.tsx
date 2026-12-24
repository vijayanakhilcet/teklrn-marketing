"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function PostRedirect({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/social#post-${id}`);
  }, [router, id]);
  return null;
}
