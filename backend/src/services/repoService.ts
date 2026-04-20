import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { simpleGit } from "simple-git";

export class RepoService {
  private readonly baseDir = path.join(os.tmpdir(), "greencompute-repos");

  async clonePublicRepo(repoUrl: string, analysisId: string): Promise<string> {
    this.assertPublicGitHubUrl(repoUrl);

    await fs.mkdir(this.baseDir, { recursive: true });
    const targetDir = path.join(this.baseDir, analysisId);

    await fs.rm(targetDir, { recursive: true, force: true });

    const git = simpleGit();
    await git.clone(repoUrl, targetDir, ["--depth", "1"]);

    return targetDir;
  }

  async cleanup(targetDir: string): Promise<void> {
    await fs.rm(targetDir, { recursive: true, force: true });
  }

  private assertPublicGitHubUrl(repoUrl: string): void {
    let parsed: URL;

    try {
      parsed = new URL(repoUrl);
    } catch {
      throw new Error("Repository URL is invalid.");
    }

    if (parsed.protocol !== "https:") {
      throw new Error("Only HTTPS GitHub URLs are supported.");
    }

    if (parsed.hostname !== "github.com") {
      throw new Error("Only github.com repositories are supported in MVP.");
    }

    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length < 2) {
      throw new Error("Repository URL must include owner and repository name.");
    }
  }
}
