import { AnalysisResult } from "./types";

async function parseJson(response: Response): Promise<AnalysisResult> {
  const body = (await response.json()) as AnalysisResult | { message?: string };
  if (!response.ok) {
    const message = "message" in body && body.message ? body.message : "Request failed";
    throw new Error(message);
  }
  return body as AnalysisResult;
}

export async function createAnalysis(repoUrl: string): Promise<AnalysisResult> {
  const response = await fetch("/api/analyses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ repoUrl })
  });

  return parseJson(response);
}

export async function fetchAnalysis(analysisId: string): Promise<AnalysisResult> {
  const response = await fetch(`/api/analyses/${analysisId}`);
  return parseJson(response);
}
