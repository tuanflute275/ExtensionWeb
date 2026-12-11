export interface DetectResult {
  onSite: boolean;
  gameDetected: boolean;
  /** Trang đã tải xong và có màn chơi. */
  ready: boolean;
  focused: boolean;
  visible: boolean;
  typing: boolean;
}

export interface DetectorLike {
  detect(): DetectResult;
  hasGameCanvas(): boolean;
}

const HOSTS = ['daichiennguoique.xyz'];

/** Nhận diện trang game và các điều kiện cho phép gửi phím. */
export class GameDetector implements DetectorLike {
  isGameHost(): boolean {
    const h = location.hostname;
    return HOSTS.some((x) => h === x || h.endsWith(`.${x}`));
  }

  /** Game vẽ vào <canvas>; canvas hiển thị có kích thước thật nghĩa là màn chơi đã được dựng. */
  hasGameCanvas(): boolean {
    for (const c of Array.from(document.querySelectorAll('canvas'))) {
      const r = c.getBoundingClientRect();
      if (r.width >= 200 && r.height >= 120) return true;
    }
    return false;
  }

  /** Game bỏ qua phím nhắm vào ô nhập liệu, nên ta không chạy khi người dùng đang gõ. */
  isTyping(): boolean {
    const a = document.activeElement;
    if (!a) return false;
    const tag = a.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (a as HTMLElement).isContentEditable === true;
  }

  detect(): DetectResult {
    const onSite = this.isGameHost();
    const gameDetected = onSite && this.hasGameCanvas();
    return {
      onSite,
      gameDetected,
      ready: gameDetected && document.readyState === 'complete',
      focused: document.hasFocus(),
      visible: document.visibilityState === 'visible',
      typing: this.isTyping(),
    };
  }

  /** Đích của sự kiện phím, giống nơi một lần bấm thật sẽ rơi vào. */
  keyTarget(): EventTarget {
    const a = document.activeElement;
    return a && a !== document.documentElement ? a : document.body;
  }
}

/** Phím có đang nhắm vào ô nhập liệu không (dùng cho phím tắt và ghi thao tác). */
export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable === true;
}
