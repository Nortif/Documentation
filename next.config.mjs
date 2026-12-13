import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  // Static export for Cloudflare Pages (docs.nortif.com).
  output: 'export',
  reactStrictMode: true,
  // A static export has no image optimizer: page images are served as they are.
  images: { unoptimized: true },
  experimental: {
    // One 404 page for every language (the site has a root layout per language).
    globalNotFound: true,
  },
  // Local Docker dev environment: reached through the Caddy proxy at http://docs.nortif.localhost.
  allowedDevOrigins: ['docs.nortif.localhost'],
};

export default withMDX(config);
