import { format } from 'sql-formatter';

/** Beautify while preserving the original keyword case (no forced upper/lowercasing). */
export function beautifySql(sql: string): string {
  return format(sql, { language: 'sql', keywordCase: 'preserve' });
}

/** Beautify and force every SQL keyword to uppercase. */
export function uppercaseSql(sql: string): string {
  return format(sql, { language: 'sql', keywordCase: 'upper' });
}

/**
 * Minify: run the real formatter first so it normalizes whitespace around string literals,
 * commas, and operators sensibly (it already tokenizes the SQL correctly, including string
 * literals), then collapse every remaining run of whitespace — including newlines — to a
 * single space. This is "good enough" rather than a byte-perfect minifier: writing our own
 * string-literal-aware whitespace stripper would just reimplement sql-formatter's tokenizer.
 */
export function minifySql(sql: string): string {
  const formatted = format(sql, { language: 'sql' });
  return formatted.replace(/\s+/g, ' ').trim();
}
