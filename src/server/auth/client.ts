"use client";
import { createAuthClient } from "@neon/auth/next";

/** Browser client; talks to the same-origin handler at /api/auth. */
export const authClient = createAuthClient();
