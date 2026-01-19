/** @type {import('next').NextConfig} */
// PWA 설정 - 일시적으로 비활성화 (빌드 속도 향상)
const withPWA = (config) => config;

const isTauriBuild = process.env.TAURI_BUILD === 'true';

const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true
  },
  // 압축 최적화 (정적 파일 포함)
  compress: true,
  // 정적 파일 캐시 헤더 최적화
  async headers() {
    return [
      {
        source: '/data/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  // Tauri 빌드 시에만 정적 내보내기 사용
  ...(isTauriBuild && {
    output: 'export',
    distDir: 'out',
    // API 라우트는 정적 내보내기와 호환되지 않으므로 별도 처리 필요
    basePath: '',
    assetPrefix: ''
  }),
  webpack: (config, { isServer, dev }) => {
    // 브라우저에서 better-sqlite3 사용 방지
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    // Tauri 빌드 시 better-sqlite3 제외
    if (isTauriBuild && !isServer) {
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push('better-sqlite3');
      }
    }

    // 프로덕션 빌드에서 console.log 제거
    if (!dev && !isServer) {
      const TerserPlugin = require('terser-webpack-plugin');

      config.optimization = {
        ...config.optimization,
        minimizer: [
          new TerserPlugin({
            terserOptions: {
              compress: {
                drop_console: true,
                drop_debugger: true,
              },
            },
          }),
          ...config.optimization.minimizer,
        ],
      };
    }

    return config;
  }
};

// Tauri 빌드가 아닐 때만 PWA 적용
module.exports = isTauriBuild ? nextConfig : withPWA(nextConfig);