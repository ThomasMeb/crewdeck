import { readdir, stat, access } from "node:fs/promises";
import { join } from "node:path";

export interface ScannedProject {
  name: string;
  path: string;
  hasGit: boolean;
  hasClaudeMd: boolean;
  lastModified: Date;
}

/**
 * Scan a directory for git repositories that could be managed as projects.
 * Looks one level deep for directories containing .git.
 */
export async function scanProjects(baseDir: string): Promise<ScannedProject[]> {
  const entries = await readdir(baseDir, { withFileTypes: true });
  const projects: ScannedProject[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;

    const dirPath = join(baseDir, entry.name);
    const hasGit = await exists(join(dirPath, ".git"));

    if (!hasGit) continue;

    const hasClaudeMd = await exists(join(dirPath, "CLAUDE.md"));
    const stats = await stat(dirPath);

    projects.push({
      name: entry.name,
      path: dirPath,
      hasGit,
      hasClaudeMd,
      lastModified: stats.mtime,
    });
  }

  return projects.sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime());
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
