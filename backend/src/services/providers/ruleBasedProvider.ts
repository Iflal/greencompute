import { Finding } from "../../types.js";
import { SuggestionDraft, SuggestionProvider } from "./suggestionProvider.js";

export class RuleBasedProvider implements SuggestionProvider {
  readonly name = "rule-based";

  async generateSuggestion(finding: Finding): Promise<SuggestionDraft> {
    switch (finding.ruleId) {
      case "sync-io-hotpath":
        return {
          summary: "Replace synchronous file I/O with non-blocking async operations.",
          rationale: "Avoiding synchronous I/O reduces event-loop blocking and lowers idle CPU cycles.",
          afterSnippet:
            "import { promises as fs } from 'node:fs';\n\nconst data = await fs.readFile(path, 'utf8');",
          estimatedGainPercent: 10,
          confidence: 0.83,
          caution: "Validate ordering assumptions if the old code relied on synchronous execution."
        };
      case "aggressive-polling":
        return {
          summary: "Increase polling interval and add adaptive backoff.",
          rationale: "Adaptive intervals reduce unnecessary compute and network usage during idle periods.",
          afterSnippet:
            "let delayMs = 5000;\nsetTimeout(async function poll() {\n  await checkStatus();\n  delayMs = Math.min(delayMs * 1.2, 30000);\n  setTimeout(poll, delayMs);\n}, delayMs);",
          estimatedGainPercent: 7,
          confidence: 0.78
        };
      case "nested-loops-js":
      case "nested-loops-py":
        return {
          summary: "Use hash maps or indexed structures to avoid nested iteration.",
          rationale: "Replacing O(n^2) scans with indexed lookups often improves both latency and CPU consumption.",
          afterSnippet:
            "const byId = new Map(itemsB.map((item) => [item.id, item]));\nconst merged = itemsA.map((a) => ({ ...a, b: byId.get(a.id) }));",
          estimatedGainPercent: 15,
          confidence: 0.75,
          caution: "Confirm that keys are unique and lookup semantics match existing behavior."
        };
      case "regex-recompile":
      case "regex-compile-py":
        return {
          summary: "Compile regular expressions once and reuse the compiled object.",
          rationale: "Regex compilation has overhead; caching avoids repeated CPU work in hot paths.",
          afterSnippet:
            "const emailPattern = /.../i;\nfor (const value of values) {\n  if (emailPattern.test(value)) {\n    // ...\n  }\n}",
          estimatedGainPercent: 5,
          confidence: 0.7
        };
      case "unbounded-loop-py":
        return {
          summary: "Add bounded retries and backoff within always-on loops.",
          rationale: "Backoff reduces tight-loop cycles and avoids unnecessary energy use during failures.",
          afterSnippet:
            "delay = 1\nwhile retries < 10:\n    success = task()\n    if success:\n        break\n    time.sleep(delay)\n    delay = min(delay * 2, 30)",
          estimatedGainPercent: 8,
          confidence: 0.72
        };
      default:
        return {
          summary: "Refactor this hot path for lower complexity and reduced repeated work.",
          rationale: "Reducing repeated computation often lowers execution time and associated energy usage.",
          afterSnippet: finding.codeExcerpt,
          estimatedGainPercent: Math.max(3, Math.round(finding.estimatedImpactPercent * 0.5)),
          confidence: 0.6
        };
    }
  }
}
