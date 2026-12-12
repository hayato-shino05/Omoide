import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* 追加の設定オプション */
  reactCompiler: true,
  allowedDevOrigins: ['localhost:3000', '192.168.1.7', '192.168.1.7:3000'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // クリックジャッキング防止
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
          // HSTS は HTTPS のみ有効。Vercel は常に HTTPS なので本番でも安全
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;
