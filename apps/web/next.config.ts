import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@pulse/shared", "@pulse/stellar"],
};

export default nextConfig;
