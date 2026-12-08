/** @type {import('next').NextConfig} */
const nextConfig = {
  // Google Maps uses a browser key; expose only this renamed variable to the client.
  env: {
    GOOGLE_MAPS_API_KEY: process.env.GOOGLE_MAPS_API_KEY || "",
  },
  images: {
    domains: ["s3-alpha-sig.figma.com", "res.cloudinary.com"],
  },
};

export default nextConfig;
