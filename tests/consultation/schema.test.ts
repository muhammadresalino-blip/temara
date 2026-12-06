import { describe, expect, it } from "vitest";
import { consultationMessageSchema } from "@/schemas/consultation.schema";

describe("consultationMessageSchema", () => {
  it("trims the message and defaults the locale", () => {
    expect(consultationMessageSchema.parse({ message: "  halo  " })).toEqual({
      message: "halo",
      locale: "id-ID",
    });
  });

  it("accepts a well-formed locale tag", () => {
    expect(
      consultationMessageSchema.parse({ message: "hi", locale: "en-US" })
        .locale
    ).toBe("en-US");
  });

  it("rejects a malformed locale instead of echoing it", () => {
    for (const locale of ["en US", "id-ID<script>", "x".repeat(21)]) {
      expect(
        consultationMessageSchema.safeParse({ message: "hi", locale }).success
      ).toBe(false);
    }
  });

  it("rejects empty and oversized messages", () => {
    expect(consultationMessageSchema.safeParse({ message: "   " }).success).toBe(
      false
    );
    expect(
      consultationMessageSchema.safeParse({ message: "a".repeat(4001) }).success
    ).toBe(false);
  });
});
