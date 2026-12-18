import crypto from 'node:crypto';

export type Plan = 'd1' | 'd7' | 'life';

export const PLAN_LABEL: Record<Plan, string> = {
  d1: '1 天',
  d7: '7 天',
  life: '永久',
};

const PLAN_MS: Record<Plan, number> = {
  d1: 24 * 60 * 60 * 1000,
  d7: 7 * 24 * 60 * 60 * 1000,
  life: 0,
};

function getSecret(): string {
  const secret = process.env.CARD_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('CARD_SECRET 未配置（至少 16 位随机字符）');
  }
  return secret;
}

function sign(part: string): string {
  return crypto.createHmac('sha256', getSecret()).update(part).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/**
 * 校验卡密。卡密格式：PD1C.<base64url(payload)>.<hmac>
 * payload = { p: 'd1' | 'd7' | 'life', n: <随机串> }
 */
export function verifyCard(code: string): { ok: true; plan: Plan } | { ok: false; error: string } {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'PD1C') {
    return { ok: false, error: '卡密格式不正确' };
  }
  const payload = parts[1];
  const sig = parts[2];

  let expected: string;
  try {
    expected = sign(payload);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '服务未配置' };
  }
  if (!safeEqual(sig, expected)) {
    return { ok: false, error: '卡密无效' };
  }

  let data: { p?: string } | null = null;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    data = null;
  }
  if (!data || typeof data.p !== 'string' || !(data.p in PLAN_MS)) {
    return { ok: false, error: '卡密无效' };
  }
  return { ok: true, plan: data.p as Plan };
}

/**
 * 激活成功后签发使用凭证（token）。
 * token 格式与卡密相同，前缀不同：PD1T.<payload>.<hmac>
 * payload = { p: plan, e: 到期时间戳(ms，0 表示永久), n: 随机串 }
 */
export function issueToken(plan: Plan): string {
  const exp = plan === 'life' ? 0 : Date.now() + PLAN_MS[plan];
  const payload = Buffer.from(
    JSON.stringify({ p: plan, e: exp, n: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  return `PD1T.${payload}.${sign(payload)}`;
}
