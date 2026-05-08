import type { ShellEnvironment } from './shell-environment';

export function fixPackagedAppPath(isDev: boolean, shellEnvironment: ShellEnvironment, log: (...args: unknown[]) => void): void {
  if (isDev) return;

  const extraPaths = ['/opt/homebrew/bin', '/usr/local/bin'];
  const currentPath = process.env.PATH ?? '';

  process.env.PATH = [...new Set([...extraPaths, ...shellEnvironment.path.split(':'), ...currentPath.split(':')])].join(':');
  log('Fixed PATH:', process.env.PATH);
}
