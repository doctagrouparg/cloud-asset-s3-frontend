import type { NextConfig } from "next";

const config: NextConfig = {
  // Leaves in .next/standalone only what the server needs. It is what goes in the Docker image.
  output: "standalone",
  // What starts it there. As no page uses it, Next.js would leave it out.
  outputFileTracingIncludes: { "/*": ["./logs/*.ts"] },
  // The images already come optimized from the delivery gate.
  images: { unoptimized: true },
  poweredByHeader: false,
  // A link to an address that does not exist does not compile.
  typedRoutes: true,
  // Without these two, "next dev" writes instructions for AI agents in the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
