import { nanoid } from "nanoid";
import { config } from "../config.js";
import { Finding, Suggestion } from "../types.js";
import { CopilotCliProvider } from "./providers/copilotCliProvider.js";
import { RuleBasedProvider } from "./providers/ruleBasedProvider.js";
import { SuggestionProvider } from "./providers/suggestionProvider.js";

export class SuggestionService {
  private readonly providers: SuggestionProvider[];

  constructor() {
    const providerList: SuggestionProvider[] = [];
    if (config.copilotCliEnabled) {
      providerList.push(new CopilotCliProvider());
    }
    providerList.push(new RuleBasedProvider());
    this.providers = providerList;
  }

  async generateSuggestions(findings: Finding[]): Promise<Suggestion[]> {
    const topFindings = findings.slice(0, 25);
    const suggestions: Suggestion[] = [];

    for (const finding of topFindings) {
      const suggestion = await this.generateForFinding(finding);
      suggestions.push(suggestion);
    }

    return suggestions;
  }

  private async generateForFinding(finding: Finding): Promise<Suggestion> {
    let lastError: unknown;

    for (const provider of this.providers) {
      try {
        const draft = await provider.generateSuggestion(finding);
        return {
          id: nanoid(),
          findingId: finding.id,
          provider: provider.name,
          summary: draft.summary,
          rationale: draft.rationale,
          beforeSnippet: finding.codeExcerpt,
          afterSnippet: draft.afterSnippet,
          estimatedGainPercent: draft.estimatedGainPercent,
          confidence: draft.confidence,
          caution: draft.caution
        };
      } catch (error) {
        lastError = error;
      }
    }

    const fallbackMessage =
      lastError instanceof Error ? lastError.message : "Unknown suggestion generation error.";

    return {
      id: nanoid(),
      findingId: finding.id,
      provider: "fallback",
      summary: "Manual optimization review suggested",
      rationale: `Automated suggestion providers failed: ${fallbackMessage}`,
      beforeSnippet: finding.codeExcerpt,
      afterSnippet: finding.codeExcerpt,
      estimatedGainPercent: Math.max(2, Math.round(finding.estimatedImpactPercent * 0.3)),
      confidence: 0.4,
      caution: "Use manual review to verify complexity and correctness improvements."
    };
  }
}
