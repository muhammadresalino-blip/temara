import { describe, expect, it } from "vitest";
import { SayaSendiriProvider } from "@/ai/providers/saya-sendiri";

function ask(provider: SayaSendiriProvider, content: string) {
  return provider.generateResponse({
    messages: [{ role: "user", content }],
  });
}

describe("SayaSendiriProvider", () => {
  it("prioritises crisis language over topic keywords", async () => {
    const result = await ask(
      new SayaSendiriProvider(),
      "aku mau mati karena kerja"
    );

    expect(result.content).toContain("tidak sendirian");
    expect(result.content).not.toContain("tempat kerja");
  });

  it("answers an ordinary work message supportively without a diagnosis", async () => {
    const result = await ask(
      new SayaSendiriProvider(),
      "aku kewalahan dengan pekerjaan"
    );

    expect(result.content.toLowerCase()).toContain("kerja");
    expect(result.content).not.toMatch(/diagnosis|resep/i);
  });

  it("does not repeat the old misleading sadness copy", async () => {
    const result = await ask(new SayaSendiriProvider(), "aku sedih sekali");

    expect(result.content).not.toContain("menyenangkan");
    expect(result.content.toLowerCase()).toContain("sedih");
  });

  it("does not carry state between requests", async () => {
    const provider = new SayaSendiriProvider();

    await ask(provider, "aku sedih");
    const second = await ask(provider, "halo");

    expect(second.content.toLowerCase()).toContain("selamat datang di temara");
    expect(second.content).not.toContain("sedih");
  });

  it("asks for clarification on very short input", async () => {
    const result = await ask(new SayaSendiriProvider(), "...");

    expect(result.content).toContain("belum menangkap maksudmu");
  });
});
