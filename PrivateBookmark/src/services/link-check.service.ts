import { parseSafeUrl } from '@/utils/url';

export type LinkStatus = 'responded' | 'no-response';

export interface LinkCheckResult {
  status: LinkStatus;
  message: string;
}

/**
 * Best-effort reachability probe. A `no-cors` fetch cannot expose the HTTP status
 * (the response is opaque) and many sites block or redirect such requests, so a
 * failure is reported as "no response", never as "site does not exist".
 * Only runs on an explicit user action.
 */
export async function checkLink(url: string, timeoutMs = 8000): Promise<LinkCheckResult> {
  const safe = parseSafeUrl(url).toString();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    await fetch(safe, {
      method: 'GET',
      mode: 'no-cors',
      redirect: 'follow',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: ctrl.signal,
    });
    return { status: 'responded', message: 'Máy chủ có phản hồi (extension không đọc được mã HTTP).' };
  } catch {
    return {
      status: 'no-response',
      message: 'Không nhận được phản hồi. Website có thể đang lỗi, chặn truy vấn hoặc mạng gặp sự cố – chưa thể kết luận.',
    };
  } finally {
    clearTimeout(timer);
  }
}
