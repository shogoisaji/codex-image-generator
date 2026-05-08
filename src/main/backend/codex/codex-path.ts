import fs from 'node:fs';

export function getCodexExecutablePath(isDev: boolean, shellResolvedCodexPath: string | null): string {
  if (shellResolvedCodexPath) return shellResolvedCodexPath;
  if (isDev) return 'codex';

  for (const candidate of ['/opt/homebrew/bin/codex', '/usr/local/bin/codex']) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // Continue with the next common install path.
    }
  }

  return 'codex';
}
