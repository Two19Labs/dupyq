import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PaperWise",
    short_name: "PaperWise",
    description: "Free Delhi University previous year questions, split by subject, unit and year.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f6f4",
    theme_color: "#0f3ffe",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
