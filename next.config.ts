import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "*.vercel.run", "*.p3.mlaiworld.com"],
  serverExternalPackages: ["better-sqlite3", "@huggingface/transformers", "onnxruntime-node", "sharp"],
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
  },
};

export default nextConfig;
