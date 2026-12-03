import { describe, expect, it } from "vitest";
import {
  getRequestId,
  jsonError,
  readJsonBody,
} from "@/lib/http";

describe("jsonError", () => {
  it("returns the standard envelope with the request ID", async () => {
    const request = new Request("http://localhost/api/test", {
      headers: { "x-request-id": "req-12345678" },
    });

    const response = jsonError(
      request,
      "RATE_LIMITED",
      "Terlalu banyak permintaan.",
      429,
      { "retry-after": "12" }
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("retry-after")).toBe("12");

    const body = await response.json();
    expect(body).toEqual({
      error: {
        code: "RATE_LIMITED",
        message: "Terlalu banyak permintaan.",
      },
      requestId: "req-12345678",
    });
  });

  it("never includes a stack trace", async () => {
    const response = jsonError(
      new Request("http://localhost/api/test"),
      "INTERNAL_ERROR",
      "Terjadi kesalahan.",
      500
    );

    const text = await response.text();
    expect(text).not.toContain("stack");
    expect(text).not.toContain("at ");
  });
});

describe("getRequestId", () => {
  it("reuses a well-formed client request ID", () => {
    const request = new Request("http://localhost", {
      headers: { "x-request-id": "abc-123_456" },
    });

    expect(getRequestId(request)).toBe("abc-123_456");
  });

  it("replaces an unsafe or too-short ID with a UUID", () => {
    const short = getRequestId(
      new Request("http://localhost", {
        headers: { "x-request-id": "short" },
      })
    );
    expect(short).toMatch(/^[0-9a-f-]{36}$/i);
    expect(short).not.toBe("short");

    const unsafe = getRequestId(
      new Request("http://localhost", {
        headers: { "x-request-id": "../../etc/passwd" },
      })
    );
    expect(unsafe).toMatch(/^[0-9a-f-]{36}$/i);
  });
});

describe("readJsonBody", () => {
  it("parses a valid JSON body", async () => {
    const result = await readJsonBody(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ message: "halo" }),
      })
    );

    expect(result).toEqual({ ok: true, data: { message: "halo" } });
  });

  it("allows an empty body", async () => {
    const result = await readJsonBody(
      new Request("http://localhost", { method: "POST", body: "" })
    );

    expect(result).toEqual({ ok: true, data: undefined });
  });

  it("rejects malformed JSON", async () => {
    const result = await readJsonBody(
      new Request("http://localhost", {
        method: "POST",
        body: "{not-json",
      })
    );

    expect(result).toMatchObject({
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
    });
  });

  it("rejects an actual body above the byte limit", async () => {
    const result = await readJsonBody(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ message: "a".repeat(100) }),
      }),
      32
    );

    expect(result).toMatchObject({
      ok: false,
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
    });
  });

  it("rejects an oversized declared content length", async () => {
    const request = new Request("http://localhost", {
      method: "POST",
      headers: { "content-length": "9999" },
      body: "{}",
    });

    const result = await readJsonBody(request, 1024);

    expect(result).toMatchObject({
      ok: false,
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
    });
  });
});
