import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { searchKnowledge, buildKnowledgePointer } from "@/modules/knowledge/retrieval";

it("debugs a long query", () => {
  const query = "sulit tidur beberapa hari ini";
  const results = searchKnowledge(query, 5);
  const out = JSON.stringify({ query, results, pointer: buildKnowledgePointer(query) }, null, 2);
  writeFileSync("tests/knowledge/debug.out.json", out, "utf8");
});
