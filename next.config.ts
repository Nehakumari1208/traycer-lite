import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required for LanceDB compatibility
  webpack: (config, { isServer }) => {
    // LanceDB contains prebuilt Node binaries that need to be externalized
    config.externals.push({
      '@lancedb/lancedb': '@lancedb/lancedb',
    });

    // KuzuDB also needs external handling for embedded database
    config.externals.push({
      'kuzu': 'kuzu',
      '@kuzu/kuzu-wasm': '@kuzu/kuzu-wasm',
      'kuzu-wasm': 'kuzu-wasm',
    });

    // Handle node modules that shouldn't be bundled
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    return config;
  },

  // External packages that should not be bundled
  serverExternalPackages: ['@lancedb/lancedb', 'kuzu', '@kuzu/kuzu-wasm', 'kuzu-wasm'],

  // Disable strict mode temporarily for better compatibility with graph libraries
  reactStrictMode: false,
};

export default nextConfig;
