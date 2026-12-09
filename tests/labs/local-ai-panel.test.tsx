// @vitest-environment jsdom
/**
 * Integration test for the local AI panel without downloading a model.
 *
 * A fake Worker records what the panel posts, so we can verify the generated
 * system prompt carries the chosen article, and that risky messages never
 * reach the model at all.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocalAIPanel } from "@/components/LocalAIPanel";
import type { LocalKnowledgeEntry } from "@/lib/local-ai-knowledge";

const sleepEntry: LocalKnowledgeEntry = {
  slug: "tidur",
  title: "Higiene Tidur yang Sehat (Sleep Hygiene)",
  excerpt:
    "Higiene tidur merujuk pada praktik dan kebiasaan yang membantu tidur berkualitas.",
  keywords: ["tidur", "insomnia"],
};

class FakeWorker {
  static instances: FakeWorker[] = [];

  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  messages: Array<Record<string, unknown>> = [];
  terminated = false;

  constructor() {
    FakeWorker.instances.push(this);
  }

  postMessage(message: Record<string, unknown>) {
    this.messages.push(message);
  }

  terminate() {
    this.terminated = true;
  }

  emit(data: Record<string, unknown>) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker as unknown as typeof Worker);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function startPanel() {
  render(<LocalAIPanel knowledge={[sleepEntry]} />);
  fireEvent.click(screen.getByRole("button", { name: /Coba AI lokal/i }));
  fireEvent.click(screen.getByRole("button", { name: /Unduh & mulai/i }));
  const worker = FakeWorker.instances[0];
  expect(worker).toBeDefined();
  return worker;
}

function submit(text: string) {
  fireEvent.change(screen.getByLabelText(/Pesan uji/i), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: /Jalankan di perangkat/i }));
}

describe("LocalAIPanel", () => {
  it("adds the matched education context to the system prompt", async () => {
    const worker = startPanel();

    await act(async () => worker.emit({ type: "ready" }));
    submit("aku sulit tidur belakangan ini");

    const generate = worker.messages.at(-1);
    expect(generate?.type).toBe("generate");
    expect(String(generate?.system)).toContain("/education/tidur");
    expect(String(generate?.system)).toContain("Jangan memberi diagnosis");
    expect(generate?.prompt).toBe("aku sulit tidur belakangan ini");
  });

  it("shows the model result and the context link", async () => {
    const worker = startPanel();

    await act(async () => worker.emit({ type: "ready" }));
    submit("aku sulit tidur belakangan ini");

    await act(async () =>
      worker.emit({ type: "result", content: "Coba atur waktu tidur yang konsisten." })
    );

    expect(
      screen.getByText("Coba atur waktu tidur yang konsisten.")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Higiene Tidur/i })).toHaveAttribute(
      "href",
      "/education/tidur"
    );
  });

  it("blocks a risky message before it reaches the model", async () => {
    const worker = startPanel();

    await act(async () => worker.emit({ type: "ready" }));
    submit("aku mau bunuh diri");

    expect(worker.messages.some((message) => message.type === "generate")).toBe(
      false
    );
    expect(screen.getByText(/tidak sendirian/i)).toBeInTheDocument();
  });
});
