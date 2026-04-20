import dotenv from "dotenv";

dotenv.config();

function getNumber(name: string, fallback: number): number {
  const value = process.env[name];
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config = {
  port: getNumber("PORT", 4000),
  allowedOrigin: process.env.ALLOWED_ORIGIN ?? "http://localhost:5173",
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-1.5-flash",
  copilotCliEnabled: (process.env.COPILOT_CLI_ENABLED ?? "true") === "true",
  maxAnalyzedFiles: getNumber("MAX_ANALYZED_FILES", 400),
  maxFileSizeBytes: getNumber("MAX_FILE_SIZE_BYTES", 350000)
};
