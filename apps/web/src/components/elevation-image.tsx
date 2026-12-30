"use client";

import { Compass } from "lucide-react";
import { useState } from "react";

export function ElevationImage({
  src,
  alt,
  className = "h-full w-full object-contain",
  loading = "lazy",
  fallbackLabel = "3D Elevation Preview",
  onClick,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  fallbackLabel?: string;
  onClick?: () => void;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F7F8F5] px-4 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E7EAE5] bg-white text-[#153C32]">
          <Compass className="h-5 w-5 text-[#8FA99A]" aria-hidden="true" />
        </span>
        <span className="text-xs font-medium text-[#737B75]">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      onClick={onClick}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
