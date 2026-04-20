import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { config } from "../config.js";
import { Finding, Severity } from "../types.js";

const SUPPORTED_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".py"]);
const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  ".next",
  "coverage",
  "venv",
  ".venv",
  "__pycache__"
]);

interface RuleMatch {
  ruleId: string;
  title: string;
  severity: Severity;
  details: string;
  estimatedImpactPercent: number;
  confidence: number;
  line: number;
  excerpt: string;
}

export class HeuristicAnalyzer {
  async scanRepository(repoPath: string): Promise<Finding[]> {
    const files = await this.collectCandidateFiles(repoPath);
    const findings: Finding[] = [];

    for (const filePath of files) {
      const absolutePath = path.join(repoPath, filePath);
      const content = await fs.readFile(absolutePath, "utf8");
      const extension = path.extname(filePath);

      const maskedContent = extension === ".py"
        ? this.maskComments(content, ".py")
        : this.maskComments(content, ".js");

      const matches = extension === ".py"
        ? this.scanPythonFile(maskedContent)
        : this.scanJavaScriptFamilyFile(maskedContent);

      for (const match of matches) {
        findings.push({
          id: nanoid(),
          filePath,
          line: match.line,
          ruleId: match.ruleId,
          title: match.title,
          severity: match.severity,
          details: match.details,
          estimatedImpactPercent: match.estimatedImpactPercent,
          confidence: match.confidence,
          codeExcerpt: match.excerpt
        });
      }
    }

    return findings
      .sort((a, b) => b.estimatedImpactPercent - a.estimatedImpactPercent)
      .slice(0, 100);
  }

  private scanJavaScriptFamilyFile(content: string): RuleMatch[] {
    const matches: RuleMatch[] = [];

    this.collectRegexMatches(
      content,
      /\b(readFileSync|writeFileSync|appendFileSync|readdirSync)\b\s*\(/g,
      (line, excerpt) => ({
        ruleId: "sync-io-hotpath",
        title: "Synchronous I/O detected",
        severity: "high",
        details: "Synchronous file operations can block event loops and increase runtime energy usage.",
        estimatedImpactPercent: 12,
        confidence: 0.88,
        line,
        excerpt
      }),
      matches
    );

    this.collectRegexMatches(
      content,
      /\bsetInterval\b\s*\([^,]+,\s*(\d+)\s*\)/g,
      (line, excerpt, groups) => {
        const interval = Number(groups?.[1] ?? "0");
        if (interval >= 5000) {
          return undefined;
        }

        return {
          ruleId: "aggressive-polling",
          title: "Aggressive polling interval",
          severity: "medium",
          details: "Frequent polling can consume unnecessary CPU and network cycles.",
          estimatedImpactPercent: 8,
          confidence: 0.79,
          line,
          excerpt
        };
      },
      matches
    );

    this.collectRegexMatches(
      content,
      /for\s*\([^)]*\)\s*\{[\s\S]{0,240}?for\s*\(/g,
      (line, excerpt) => ({
        ruleId: "nested-loops-js",
        title: "Nested loop candidate",
        severity: "high",
        details: "Nested loops often indicate quadratic runtime behavior that can be optimized.",
        estimatedImpactPercent: 14,
        confidence: 0.76,
        line,
        excerpt
      }),
      matches
    );

    this.collectRegexMatches(
      content,
      /\bnew\b\s+RegExp\b\s*\(/g,
      (line, excerpt) => ({
        ruleId: "regex-recompile",
        title: "Potential repeated RegExp compilation",
        severity: "medium",
        details: "Constructing regular expressions repeatedly can increase CPU usage in hot paths.",
        estimatedImpactPercent: 6,
        confidence: 0.67,
        line,
        excerpt
      }),
      matches
    );

    return matches;
  }

  private scanPythonFile(content: string): RuleMatch[] {
    const matches: RuleMatch[] = [];

    this.collectRegexMatches(
      content,
      /for\s+.+:\n(?:[ \t]{2,}.+\n){0,8}[ \t]{2,}for\s+.+:/g,
      (line, excerpt) => ({
        ruleId: "nested-loops-py",
        title: "Nested loop candidate",
        severity: "high",
        details: "Nested loops may cause quadratic behavior and can often be vectorized or indexed.",
        estimatedImpactPercent: 14,
        confidence: 0.74,
        line,
        excerpt
      }),
      matches
    );

    this.collectRegexMatches(
      content,
      /\bwhile\b\s+True\b\s*:/g,
      (line, excerpt) => ({
        ruleId: "unbounded-loop-py",
        title: "Unbounded loop detected",
        severity: "medium",
        details: "Always-true loops should include backoff or bounded exit conditions where possible.",
        estimatedImpactPercent: 9,
        confidence: 0.72,
        line,
        excerpt
      }),
      matches
    );

    this.collectRegexMatches(
      content,
      /\bre\.compile\b\s*\(/g,
      (line, excerpt) => ({
        ruleId: "regex-compile-py",
        title: "Repeated regex compilation candidate",
        severity: "low",
        details: "Regex compilation should be cached when invoked in repeated execution paths.",
        estimatedImpactPercent: 4,
        confidence: 0.63,
        line,
        excerpt
      }),
      matches
    );

    return matches;
  }

  private collectRegexMatches(
    content: string,
    regex: RegExp,
    mapper: (
      line: number,
      excerpt: string,
      groups?: RegExpExecArray
    ) => RuleMatch | undefined,
    output: RuleMatch[]
  ): void {
    let result: RegExpExecArray | null;

    while ((result = regex.exec(content)) !== null) {
      const line = this.lineFromIndex(content, result.index);
      const excerpt = this.extractSnippet(content, line);
      const mapped = mapper(line, excerpt, result);
      if (mapped) {
        output.push(mapped);
      }
    }
  }

  private maskComments(content: string, extension: string): string {
    if (extension === ".py") {
      return content.replace(/#.*/g, (match) => " ".repeat(match.length));
    }
    return content.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, (match) =>
      match
        .split("\n")
        .map((line) => " ".repeat(line.length))
        .join("\n")
    );
  }

  private lineFromIndex(content: string, index: number): number {
    return content.slice(0, index).split("\n").length;
  }

  private extractSnippet(content: string, line: number): string {
    const lines = content.split("\n");
    const start = Math.max(0, line - 2);
    const end = Math.min(lines.length, line + 1);
    return lines.slice(start, end).join("\n");
  }

  private async collectCandidateFiles(repoPath: string): Promise<string[]> {
    const results: string[] = [];
    await this.walk(repoPath, repoPath, results);
    return results.slice(0, config.maxAnalyzedFiles);
  }

  private async walk(baseDir: string, currentDir: string, output: string[]): Promise<void> {
    if (output.length >= config.maxAnalyzedFiles) {
      return;
    }

    const entries = await fs.readdir(currentDir, { withFileTypes: true });

    for (const entry of entries) {
      if (output.length >= config.maxAnalyzedFiles) {
        return;
      }

      const absolute = path.join(currentDir, entry.name);
      const relative = path.relative(baseDir, absolute);

      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          await this.walk(baseDir, absolute, output);
        }
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const extension = path.extname(entry.name);
      if (!SUPPORTED_EXTENSIONS.has(extension)) {
        continue;
      }

      const stats = await fs.stat(absolute);
      if (stats.size > config.maxFileSizeBytes) {
        continue;
      }

      output.push(relative.replaceAll("\\", "/"));
    }
  }
}
