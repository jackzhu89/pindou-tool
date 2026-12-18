export type Plan = 'd1' | 'd7' | 'life';

export const PLAN_LABEL: Record<Plan, string> = {
  d1: '1 天',
  d7: '7 天',
  life: '永久',
};

export interface CardSession {
  plan: Plan;
  /** 到期时间戳（毫秒）；0 表示永久 */
  exp: number;
  label: string;
}

const TOKEN_KEY = 'pindou_card_token';

function decodeBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function parseToken(token: string): CardSession | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== 'PD1T') return null;
    const data = JSON.parse(decodeBase64Url(parts[1])) as { p?: string; e?: number };
    const plan = data?.p as Plan;
    if (!plan || !(plan in PLAN_LABEL)) return null;
    const exp = typeof data.e === 'number' ? data.e : 0;
    if (plan !== 'life' && exp > 0 && Date.now() > exp) return null;
    return { plan, exp, label: PLAN_LABEL[plan] };
  } catch {
    return null;
  }
}

export function loadSession(): CardSession | null {
  if (typeof window === 'undefined') return null;
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  const session = parseToken(token);
  if (!session) {
    window.localStorage.removeItem(TOKEN_KEY);
    return null;
  }
  return session;
}

export function saveSession(token: string): CardSession | null {
  const session = parseToken(token);
  if (!session) return null;
  window.localStorage.setItem(TOKEN_KEY, token);
  return session;
}

export function clearSession(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

export function formatRemaining(exp: number): string {
  if (!exp) return '永久有效';
  const ms = exp - Date.now();
  if (ms <= 0) return '已过期';
  const totalMinutes = Math.ceil(ms / 60000);
  const d = Math.floor(totalMinutes / (60 * 24));
  const h = Math.floor((totalMinutes % (60 * 24)) / 60);
  const m = totalMinutes % 60;
  if (d > 0) return `${d} 天 ${h} 小时`;
  if (h > 0) return `${h} 小时 ${m} 分钟`;
  return `${m} 分钟`;
}
