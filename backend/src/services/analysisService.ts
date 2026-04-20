import { AnalysisStore } from "../storage.js";
import { AnalysisResult } from "../types.js";
import { HeuristicAnalyzer } from "./heuristicAnalyzer.js";
import { RepoService } from "./repoService.js";
import { ReportService } from "./reportService.js";
import { SuggestionService } from "./suggestionService.js";

export class AnalysisService {
  constructor(
    private readonly store: AnalysisStore,
    private readonly repoService: RepoService,
    private readonly analyzer: HeuristicAnalyzer,
    private readonly suggestionService: SuggestionService,
    private readonly reportService: ReportService
  ) {}

  start(repoUrl: string): AnalysisResult {
    const record = this.store.create(repoUrl);
    void this.run(record.id);
    return record;
  }

  get(analysisId: string): AnalysisResult | undefined {
    return this.store.get(analysisId);
  }

  private async run(analysisId: string): Promise<void> {
    const current = this.store.get(analysisId);
    if (!current) {
      return;
    }

    let checkoutDir: string | undefined;

    try {
      this.update(analysisId, "cloning", 12, "Cloning repository");
      checkoutDir = await this.repoService.clonePublicRepo(current.repoUrl, analysisId);

      this.update(analysisId, "scanning", 38, "Scanning code heuristics");
      const findings = await this.analyzer.scanRepository(checkoutDir);

      this.store.update(analysisId, { findings });
      this.update(analysisId, "suggesting", 67, "Generating refactor suggestions");
      const suggestions = await this.suggestionService.generateSuggestions(findings);

      this.store.update(analysisId, { suggestions });
      this.update(analysisId, "reporting", 86, "Building carbon footprint report");
      const report = await this.reportService.generateReport(current.repoUrl, findings, suggestions);

      this.store.update(analysisId, {
        status: "completed",
        progress: 100,
        statusMessage: "Analysis complete",
        report
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected analysis failure.";
      const existing = this.store.get(analysisId);
      const errors = existing ? [...existing.errors, message] : [message];

      this.store.update(analysisId, {
        status: "failed",
        progress: 100,
        statusMessage: "Analysis failed",
        errors
      });
    } finally {
      if (checkoutDir) {
        await this.repoService.cleanup(checkoutDir);
      }
    }
  }

  private update(
    analysisId: string,
    status: AnalysisResult["status"],
    progress: number,
    statusMessage: string
  ): void {
    this.store.update(analysisId, {
      status,
      progress,
      statusMessage
    });
  }
}
