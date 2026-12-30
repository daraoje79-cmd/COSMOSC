import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "COSMOSC",
    short_name: "COSMOSC",
    description:
      "Creator economy platform for Nigeria: profile, feed, and direct Naira payouts.",
    start_url: "/feed",
    display: "standalone",
    background_color: "#0b1220",
    theme_color: "#16c79a",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "48x48",
        type: "image/x-icon",
      },
    ],
  };
}
