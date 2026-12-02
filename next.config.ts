import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The old per-subject practice page lives in the Analyzer now. Redirecting here (at the edge)
  // costs no function invocation; crawlers still request these old URLs.
  async redirects() {
    return [{ source: "/s/:slug/practice", destination: "/analyzer?subject=:slug", permanent: true }];
  },
};

export default nextConfig;
