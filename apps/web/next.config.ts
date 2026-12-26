import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@designkardo/shared-types",
    "@designkardo/validation",
    "@designkardo/ui",
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
