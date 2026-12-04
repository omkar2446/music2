import type { NextConfig } from "next";

// No CSP yet: artwork loads from many rotating provider hosts and the theme boot
// script is inline, so a strict policy needs nonces first (see README roadmap).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Allow the dev-only HMR socket from loopback and LAN browser addresses.
  // This setting has no effect in production.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
