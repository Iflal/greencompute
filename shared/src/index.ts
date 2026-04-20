export type AnalysisStatus =
  | "queued"
  | "cloning"
  | "scanning"
  | "suggesting"
  | "reporting"
  | "completed"
  | "failed";

export type Severity = "low" | "medium" | "high";

export interface Finding {
  id: string;
  filePath: string;
  line: number;
  ruleId: string;
  title: string;
  severity: Severity;
  details: string;
  estimatedImpactPercent: number;
  confidence: number;
  codeExcerpt: string;
}

export interface Suggestion {
  id: string;
  findingId: string;
  provider: string;
  summary: string;
  rationale: string;
  beforeSnippet: string;
  afterSnippet: string;
  estimatedGainPercent: number;
  confidence: number;
  caution?: string;
}

export interface CarbonReport {
  headline: string;
  narrative: string;
  methodology: string;
  keyTakeaways: string[];
  estimatedReductionRange: {
    min: number;
    max: number;
  };
  disclaimers: string[];
}

export interface AnalysisResult {
  id: string;
  repoUrl: string;
  status: AnalysisStatus;
  progress: number;
  statusMessage: string;
  createdAt: string;
  updatedAt: string;
  findings: Finding[];
  suggestions: Suggestion[];
  report?: CarbonReport;
  errors: string[];
}

export interface StartAnalysisRequest {
  repoUrl: string;
}
