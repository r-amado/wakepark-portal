import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "nodemailer", "pg"],
  outputFileTracingIncludes: {
    "/*": ["./private/documents/**/*", "./private/explore3d/**/*", "./data/catalog.json", "./migrations/**/*"],
  },
  poweredByHeader: false,
};

export default nextConfig;
