import type { NextConfig } from "next";

const agent = `http://127.0.0.1:${process.env.AGENT_PORT ?? 3141}`;

const config: NextConfig = {
  // Gzip would buffer the chat's event stream.
  compress: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${agent}/api/:path*` }];
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default config;
