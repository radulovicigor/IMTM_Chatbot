/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['@lancedb/lancedb', 'apache-arrow'],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals.push('@lancedb/lancedb', 'apache-arrow');
    }
    return config;
  },
};

module.exports = nextConfig;

