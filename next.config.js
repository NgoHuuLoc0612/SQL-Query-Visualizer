/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep node-sql-parser on the server only
  experimental: {
    serverComponentsExternalPackages: ["node-sql-parser"],
  },

  webpack: (config, { isServer }) => {
    if (!isServer) {
      // When building client bundle, replace node-sql-parser with an empty module
      // so it never gets bundled into the browser
      config.resolve.alias = {
        ...config.resolve.alias,
        "node-sql-parser": false,
      };
    }
    return config;
  },
};

module.exports = nextConfig;
