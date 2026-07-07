import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dataset Route Handlers read the CSV/ folder from disk at request time.
  // Next's file tracer can't follow the dynamic fs reads, so include the folder
  // explicitly in the serverless bundle used on Vercel.
  outputFileTracingIncludes: {
    "/api/datasets": ["./CSV/**/*"],
    "/api/datasets/[name]": ["./CSV/**/*"],
  },
};

export default nextConfig;
