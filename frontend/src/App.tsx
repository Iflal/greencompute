import { FormEvent, useEffect, useMemo, useState } from "react";
import { createAnalysis, fetchAnalysis } from "./api";
import { AnalysisResult, AnalysisStatus, Finding, Suggestion } from "./types";

const STATUS_ORDER: AnalysisStatus[] = [
  "queued",
  "cloning",
  "scanning",
  "suggesting",
  "reporting",
  "completed"
];

function isTerminal(status: AnalysisStatus): boolean {
  return status === "completed" || status === "failed";
}

function formatPercent(value: number): string {
  return `${value.toFixed(0)}%`;
}

function sortByImpact(items: Finding[]): Finding[] {
  return [...items].sort((a, b) => b.estimatedImpactPercent - a.estimatedImpactPercent);
}

function sortSuggestions(items: Suggestion[]): Suggestion[] {
  return [...items].sort((a, b) => b.estimatedGainPercent - a.estimatedGainPercent);
}

export default function App(): JSX.Element {
  const [repoUrl, setRepoUrl] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!analysis || isTerminal(analysis.status)) {
      return;
    }

    const timer = window.setInterval(async () => {
      try {
        const next = await fetchAnalysis(analysis.id);
        setAnalysis(next);
      } catch (pollError) {
        const message = pollError instanceof Error ? pollError.message : "Polling failed";
        setError(message);
      }
    }, 2200);

    return () => window.clearInterval(timer);
  }, [analysis]);

  const findings = useMemo(() => (analysis ? sortByImpact(analysis.findings) : []), [analysis]);
  const suggestions = useMemo(
    () => (analysis ? sortSuggestions(analysis.suggestions) : []),
    [analysis]
  );

  const activeStageIndex = analysis
    ? STATUS_ORDER.indexOf(analysis.status === "failed" ? "reporting" : analysis.status)
    : -1;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const created = await createAnalysis(repoUrl.trim());
      setAnalysis(created);
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Unable to start analysis";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <p className="eyebrow">GreenCompute</p>
        <h1>Codebase Optimizer for Climate-Aware Engineering</h1>
        <p className="hero-copy">
          Paste a public GitHub repository and receive hotspot findings, refactor suggestions, and a
          carbon-footprint narrative report.
        </p>
      </header>

      <section className="panel input-panel">
        <form onSubmit={handleSubmit} className="repo-form">
          <label htmlFor="repoUrl">Repository URL</label>
          <div className="repo-form-row">
            <input
              id="repoUrl"
              name="repoUrl"
              type="url"
              placeholder="https://github.com/owner/repository"
              value={repoUrl}
              onChange={(event) => setRepoUrl(event.target.value)}
              required
            />
            <button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Analyze Repo"}
            </button>
          </div>
        </form>
        <p className="input-note">
          MVP currently supports public github.com repositories only. Private repo OAuth can be added
          next.
        </p>
      </section>

      {error && (
        <section className="panel error-panel">
          <h2>Something went wrong</h2>
          <p>{error}</p>
        </section>
      )}

      {analysis && (
        <>
          <section className="panel progress-panel">
            <div className="progress-head">
              <h2>Analysis Progress</h2>
              <span className="status-pill">{analysis.statusMessage}</span>
            </div>
            <div className="progress-row">
              <progress
                className="progress-track"
                value={analysis.progress}
                max={100}
                aria-label="Analysis progress"
              />
              <span className="progress-value">{analysis.progress}%</span>
            </div>
            <ol className="stage-list">
              {STATUS_ORDER.map((status, index) => {
                const active = index <= activeStageIndex;
                return (
                  <li key={status} className={active ? "active" : ""}>
                    {status}
                  </li>
                );
              })}
            </ol>
            {analysis.errors.length > 0 && (
              <div className="analysis-errors">
                {analysis.errors.map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            )}
          </section>

          <section className="grid two-up">
            <article className="panel metric-panel">
              <h3>Hotspot Findings</h3>
              <p className="metric-copy">
                {findings.length} findings detected across this repository. Showing top {Math.min(8, findings.length)}.
              </p>
              <div className="finding-list">
                {findings.slice(0, 8).map((finding) => (
                  <div className="finding-card" key={finding.id}>
                    <div className="finding-top">
                      <strong>{finding.title}</strong>
                      <span className={`severity ${finding.severity}`}>{finding.severity}</span>
                    </div>
                    <p className="finding-meta">
                      {finding.filePath}:{finding.line} • estimated impact {formatPercent(finding.estimatedImpactPercent)} •
                      confidence {formatPercent(finding.confidence * 100)}
                    </p>
                    <p>{finding.details}</p>
                  </div>
                ))}
                {findings.length === 0 && <p className="empty-copy">No findings yet. Results appear after scanning.</p>}
              </div>
            </article>

            <article className="panel metric-panel">
              <h3>Refactor Suggestions</h3>
              <p className="metric-copy">Prioritized by modeled gain. Review and test before applying.</p>
              <div className="suggestion-list">
                {suggestions.slice(0, 8).map((suggestion) => (
                  <div className="suggestion-card" key={suggestion.id}>
                    <div className="suggestion-top">
                      <strong>{suggestion.summary}</strong>
                      <span>{suggestion.provider}</span>
                    </div>
                    <p className="suggestion-meta">
                      gain {formatPercent(suggestion.estimatedGainPercent)} • confidence {formatPercent(suggestion.confidence * 100)}
                    </p>
                    <p>{suggestion.rationale}</p>
                    {suggestion.caution && <p className="caution">Caution: {suggestion.caution}</p>}
                  </div>
                ))}
                {suggestions.length === 0 && (
                  <p className="empty-copy">Suggestions appear after the suggestion generation stage.</p>
                )}
              </div>
            </article>
          </section>

          <section className="panel report-panel">
            <h2>Carbon Footprint Report</h2>
            {analysis.report ? (
              <div className="report-grid">
                <article>
                  <h3>{analysis.report.headline}</h3>
                  <p>{analysis.report.narrative}</p>
                  <p>
                    Estimated reduction range: <span className="reduction-badge">{analysis.report.estimatedReductionRange.min}% - {analysis.report.estimatedReductionRange.max}%</span>
                  </p>
                </article>
                <article>
                  <h4>Methodology</h4>
                  <p>{analysis.report.methodology}</p>
                </article>
                <article>
                  <h4>Key Takeaways</h4>
                  <ul>
                    {analysis.report.keyTakeaways.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <h4>Disclaimers</h4>
                  <ul>
                    {analysis.report.disclaimers.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
              </div>
            ) : (
              <p className="empty-copy">The report is generated once analysis and suggestion stages finish.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
