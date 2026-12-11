/** crypto.randomUUID is available in both the service worker and page contexts (secure origin/extension). */
export function generateId(): string {
  return crypto.randomUUID();
}
