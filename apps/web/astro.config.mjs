import { defineConfig } from "astro/config";
import react from "@astrojs/react";

export default defineConfig({
  output: "static",
  integrations: [react()],
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "viewport",
  },
});
