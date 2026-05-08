import { execFileSync } from 'node:child_process';

export type ShellEnvironment = {
  path: string;
  codexExecutablePath: string | null;
};

export function loadLoginShellEnvironment(log: (...args: unknown[]) => void): ShellEnvironment {
  const fallbackPath = process.env.PATH ?? '';

  try {
    const output = execFileSync(
      '/bin/zsh',
      ['-ilc', 'printf "__CODEX_IMAGE_GEN_PATH__=%s\\n__CODEX_IMAGE_GEN_CODEX__=%s\\n" "$PATH" "$(command -v codex 2>/dev/null)"'],
      { encoding: 'utf8' },
    );
    const shellPath = output.match(/^__CODEX_IMAGE_GEN_PATH__=(.*)$/m)?.[1] ?? fallbackPath;
    const codexExecutablePath = output.match(/^__CODEX_IMAGE_GEN_CODEX__=(.*)$/m)?.[1] ?? '';
    return {
      path: shellPath || fallbackPath,
      codexExecutablePath: codexExecutablePath || null,
    };
  } catch (error) {
    log('Failed to load login shell environment:', error instanceof Error ? error.message : error);
    return {
      path: fallbackPath,
      codexExecutablePath: null,
    };
  }
}
