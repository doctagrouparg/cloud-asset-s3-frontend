import type { NextConfig } from "next";

const config: NextConfig = {
  // Leaves in .next/standalone only what the server needs. It is what goes in the Docker image.
  output: "standalone",
  // The images already come optimized from the delivery gate.
  images: { unoptimized: true },
  poweredByHeader: false,
  // Without these two, "next dev" writes instructions for AI agents in the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
