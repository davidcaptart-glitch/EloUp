"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Review from "@/components/Review";
import { Skeleton } from "@/components/ui";

function FromUrl() {
  const params = useSearchParams();
  const ply = params.get("jugada");
  return <Review id={params.get("id") ?? ""} initialPly={ply != null && /^\d+$/.test(ply) ? Number(ply) : null} variant={params.get("variante")} />;
}

export default function Page() {
  return <Suspense fallback={<Skeleton className="h-[70vh]" />}><FromUrl /></Suspense>;
}
