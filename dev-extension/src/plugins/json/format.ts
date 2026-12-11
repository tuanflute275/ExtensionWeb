import { beautifyXml as beautifyXmlImpl } from './parse';

/** Pretty-prints JSON text with 2-space indentation. Throws if `text` isn't valid JSON. */
export function beautifyJson(text: string): string {
  const parsed: unknown = JSON.parse(text);
  return JSON.stringify(parsed, null, 2);
}

/** Collapses JSON text to its most compact valid representation. Throws if invalid. */
export function minifyJson(text: string): string {
  const parsed: unknown = JSON.parse(text);
  return JSON.stringify(parsed);
}

/** Re-exported for convenience so popups only need to import from `./format`. */
export function beautifyXml(xml: string): string {
  return beautifyXmlImpl(xml);
}
