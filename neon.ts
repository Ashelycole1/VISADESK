import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true, // managed Better Auth in the neon_auth schema
  buckets: {
    documents: {}, // private by default; never public_read
  },
});
