import fs from 'node:fs';

export function createDebugLogger(logFile: string | null): (...args: unknown[]) => void {
  return (...args: unknown[]) => {
    const message = `${args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' ')}\n`;
    if (logFile) fs.appendFileSync(logFile, message);
    console.log(...args);
  };
}
