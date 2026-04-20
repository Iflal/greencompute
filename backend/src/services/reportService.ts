import { config } from "../config.js";
import { CarbonReport, Finding, Suggestion } from "../types.js";

interface GeminiReportPayload {
  headline: string;
  narrative: string;
  methodology: string;
  keyTakeaways: string[];
}

export class ReportService {
  async generateReport(
    repoUrl: string,
    findings: Finding[],
    suggestions: Suggestion[]
  ): Promise<CarbonReport> {
    const reductionRange = this.estimateReductionRange(suggestions);

    if (config.geminiApiKey) {
      try {
        const generated = await this.generateWithGemini(repoUrl, findings, suggestions, reductionRange);
        return {
          ...generated,
          estimatedReductionRange: reductionRange,
          disclaimers: this.disclaimers()
        };
      } catch {
        // Falls through to deterministic report generation.
      }
    }

    return this.generateFallbackReport(repoUrl, findings, suggestions, reductionRange);
  }

  private async generateWithGemini(
    repoUrl: string,
    findings: Finding[],
    suggestions: Suggestion[],
    reductionRange: { min: number; max: number }
  ): Promise<GeminiReportPayload> {
    const bySeverity = findings.reduce<Record<string, number>>((acc, finding) => {
      acc[finding.severity] = (acc[finding.severity] ?? 0) + 1;
      return acc;
    }, {});

    const prompt = [
      "Generate a short software sustainability report for a code repository.",
      "Return strict JSON with keys: headline, narrative, methodology, keyTakeaways.",
      `Repository: ${repoUrl}`,
      `Findings: ${findings.length}`,
      `Suggestions: ${suggestions.length}`,
      `Severity counts: ${JSON.stringify(bySeverity)}`,
      `Estimated reduction range (%): ${reductionRange.min}-${reductionRange.max}`,
      "Constraints:",
      "- Use directional language and uncertainty-aware wording.",
      "- Avoid claims of verified or certified carbon reduction.",
      "- Keep narrative under 140 words.",
      "- keyTakeaways must include exactly 3 bullet points."
    ].join("\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent?key=${config.geminiApiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.3
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini request failed: ${response.status}`);
    }

    const body = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Gemini response did not include text output.");
    }

    const parsed = this.extractJsonPayload(text);
    if (!parsed) {
      throw new Error("Gemini output was not parseable JSON.");
    }

    return parsed;
  }

  private extractJsonPayload(text: string): GeminiReportPayload | undefined {
    const firstBrace = text.indexOf("{");
    const lastBrace = text.lastIndexOf("}");
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
      return undefined;
    }

    const raw = text.slice(firstBrace, lastBrace + 1);

    try {
      const parsed = JSON.parse(raw) as GeminiReportPayload;
      if (
        !parsed.headline ||
        !parsed.narrative ||
        !parsed.methodology ||
        !Array.isArray(parsed.keyTakeaways)
      ) {
        return undefined;
      }
      return parsed;
    } catch {
      return undefined;
    }
  }

  private generateFallbackReport(
    repoUrl: string,
    findings: Finding[],
    suggestions: Suggestion[],
    reductionRange: { min: number; max: number }
  ): CarbonReport {
    const topRules = this.topRuleSummary(findings);

    return {
      headline: "GreenCompute directional sustainability snapshot",
      narrative: `Analysis of ${repoUrl} found ${findings.length} optimization opportunities. The largest energy-saving potential appears in ${topRules}. Applying high-confidence refactors could reduce compute demand in hotspots by approximately ${reductionRange.min}% to ${reductionRange.max}% under similar workloads.`,
      methodology:
        "Estimate derived from static complexity heuristics, issue severity weighting, and modeled efficiency gains from suggested refactors.",
      keyTakeaways: [
        `Detected ${findings.filter((item) => item.severity === "high").length} high-severity inefficiency patterns.`,
        `${suggestions.filter((item) => item.confidence >= 0.7).length} suggestions are currently high-confidence candidates.`,
        "Prioritize algorithmic complexity and blocking I/O changes first for strongest impact."
      ],
      estimatedReductionRange: reductionRange,
      disclaimers: this.disclaimers()
    };
  }

  private topRuleSummary(findings: Finding[]): string {
    const counts = new Map<string, number>();
    for (const finding of findings) {
      counts.set(finding.ruleId, (counts.get(finding.ruleId) ?? 0) + 1);
    }

    const top = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([rule]) => rule);

    return top.length > 0 ? top.join(" and ") : "general hot-path inefficiencies";
  }

  private estimateReductionRange(suggestions: Suggestion[]): { min: number; max: number } {
    const rawPotential = suggestions
      .slice(0, 12)
      .reduce((sum, suggestion) => sum + suggestion.estimatedGainPercent * suggestion.confidence, 0);

    const center = Math.max(4, Math.min(65, Math.round(rawPotential * 0.22)));
    const min = Math.max(2, center - 7);
    const max = Math.min(80, center + 7);

    return { min, max };
  }

  private disclaimers(): string[] {
    return [
      "This report provides directional engineering estimates and not certified carbon accounting.",
      "Actual energy impact depends on runtime workload, infrastructure, and deployment configuration.",
      "Review and test all generated suggestions before applying production changes."
    ];
  }
}
