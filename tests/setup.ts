import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

/**
 * Testing Library only registers automatic cleanup when Vitest globals are
 * enabled. This project imports `describe`/`it` explicitly, so rendered trees
 * would otherwise accumulate across tests and break queries and tab order.
 */
afterEach(() => {
  cleanup();
});
