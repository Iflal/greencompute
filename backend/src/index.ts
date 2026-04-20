import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { AnalysisStore } from "./storage.js";
import { StartAnalysisRequest } from "./types.js";
import { AnalysisService } from "./services/analysisService.js";
import { HeuristicAnalyzer } from "./services/heuristicAnalyzer.js";
import { RepoService } from "./services/repoService.js";
import { ReportService } from "./services/reportService.js";
import { SuggestionService } from "./services/suggestionService.js";

const app = express();

app.use(
  cors({
    origin: config.allowedOrigin
  })
);
app.use(express.json());

const store = new AnalysisStore();
const analysisService = new AnalysisService(
  store,
  new RepoService(),
  new HeuristicAnalyzer(),
  new SuggestionService(),
  new ReportService()
);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "greencompute-backend" });
});

app.post("/api/analyses", (req, res) => {
  const body = req.body as StartAnalysisRequest;
  const repoUrl = body?.repoUrl?.trim();

  if (!repoUrl) {
    res.status(400).json({ message: "repoUrl is required" });
    return;
  }

  const record = analysisService.start(repoUrl);
  res.status(202).json(record);
});

app.get("/api/analyses/:analysisId", (req, res) => {
  const record = analysisService.get(req.params.analysisId);

  if (!record) {
    res.status(404).json({ message: "Analysis not found" });
    return;
  }

  res.json(record);
});

app.listen(config.port, () => {
  console.log(`GreenCompute backend listening on port ${config.port}`);
});
