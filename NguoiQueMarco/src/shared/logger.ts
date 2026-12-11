import type { LogEntry } from './types';

const MAX = 300;
const buffer: LogEntry[] = [];

function push(level: LogEntry['level'], msg: string): void {
  buffer.push({ t: Date.now(), level, msg });
  if (buffer.length > MAX) buffer.shift();
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : level === 'debug' ? console.debug : console.info;
  fn(`[SFCA] ${msg}`);
}

export const log = {
  debug: (m: string) => push('debug', m),
  info: (m: string) => push('info', m),
  warn: (m: string) => push('warn', m),
  error: (m: string) => push('error', m),
  entries: (): LogEntry[] => buffer.slice(),
};
