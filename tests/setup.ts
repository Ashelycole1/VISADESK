import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// Component tests render into jsdom; unmount between tests. Node-only suites have no document.
afterEach(async () => {
  if (typeof document !== "undefined") (await import("@testing-library/react")).cleanup();
});
