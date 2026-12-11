import cronstrue from 'cronstrue';
import { parseExpression } from 'cron-parser';

export const DEFAULT_CRON_EXPRESSION = '*/5 * * * *';
const NEXT_RUN_COUNT = 5;

export interface CronEvaluation {
  explanation: string;
  nextRuns: Date[];
}

export type CronEvaluationResult =
  { ok: true; value: CronEvaluation } | { ok: false; error: string };

/**
 * Explains a cron expression in plain English (cronstrue) and computes its next N run times
 * (cron-parser). Both libraries throw on malformed input, which we catch and surface as a
 * friendly error instead of letting the popup crash.
 */
export function evaluateCronExpression(expression: string): CronEvaluationResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a cron expression.' };
  }

  try {
    const explanation = cronstrue.toString(trimmed, {
      throwExceptionOnParseError: true,
      verbose: true,
    });
    const interval = parseExpression(trimmed);

    const nextRuns: Date[] = [];
    for (let i = 0; i < NEXT_RUN_COUNT; i += 1) {
      nextRuns.push(interval.next().toDate());
    }

    return { ok: true, value: { explanation, nextRuns } };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}
