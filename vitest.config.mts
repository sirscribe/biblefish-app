import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // apps/ too. The web app has pure logic worth testing (lib/follow.ts) and
    // was silently outside the suite.
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
  },
});
