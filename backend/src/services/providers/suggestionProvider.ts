import { Finding } from "../../types.js";

export interface SuggestionDraft {
  summary: string;
  rationale: string;
  afterSnippet: string;
  estimatedGainPercent: number;
  confidence: number;
  caution?: string;
}

export interface SuggestionProvider {
  readonly name: string;
  generateSuggestion(finding: Finding): Promise<SuggestionDraft>;
}
