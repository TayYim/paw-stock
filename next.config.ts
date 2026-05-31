import type { NextConfig } from "next";

const shouldExternalizePglite = process.env.PAW_STOCK_DB_DRIVER === "pglite";

const nextConfig: NextConfig = {
  ...(shouldExternalizePglite ? { serverExternalPackages: ["@electric-sql/pglite"] } : {}),
};

export default nextConfig;
