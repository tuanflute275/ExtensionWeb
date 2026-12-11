export const LIMITS = { title: 300, description: 2000, tag: 40, tags: 30, folder: 80 } as const;

export function cleanText(s: string, max: number): string {
  // strip control characters (keeps \t and \n)
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
}

export function cleanTags(tags: string[]): string[] {
  const seen = new Set<string>();
  for (const t of tags) {
    const c = cleanText(t, LIMITS.tag).toLowerCase();
    if (c) seen.add(c);
  }
  return [...seen].slice(0, LIMITS.tags);
}

export function parseTagInput(s: string): string[] {
  return cleanTags(s.split(/[,;\n]/));
}

/** Only http(s) image URLs or small base64 data images are kept. */
export function cleanFavicon(s: string): string {
  const v = s.trim();
  if (/^https?:\/\//i.test(v) && v.length < 2048) return v;
  if (v.length < 20000 && /^data:image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
  return '';
}

export function checkPasswordStrength(pw: string): { ok: boolean; score: number; message: string } {
  let score = 0;
  if (pw.length >= 12) score++;
  if (pw.length >= 16) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < 10) return { ok: false, score: Math.min(score, 1), message: 'Dùng ít nhất 10 ký tự.' };
  return { ok: true, score, message: score >= 4 ? 'Mạnh' : score >= 3 ? 'Tốt' : 'Trung bình – nên dài hơn' };
}
