import { defineConfig } from "astro/config";
import react from "@astrojs/react";

export default defineConfig({
  site: "https://divyanshukumar.me",
  output: "static",
  integrations: [react()],
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "viewport",
  },
});
