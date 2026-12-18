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

const PLAN_BY_CODE: Record<number, Plan> = { 1: 'd1', 2: 'd7', 3: 'life' };

/**
 * 校验卡密。卡密格式：PD1.<base64url(4 字节 payload + 6 字节 HMAC 截断)>（18 个字符）
 * payload = [套餐码 1 字节(1=d1,2=d7,3=life), 随机数 3 字节]
 * 注：旧的 PD1C. 长卡密已作废，不再接受。
 */
export function verifyCard(code: string): { ok: true; plan: Plan } | { ok: false; error: string } {
  const c = code.trim();

  // ---- 短卡密 ----
  if (c.startsWith('PD1.')) {
    const m = /^PD1\.([A-Za-z0-9_-]{14})$/.exec(c);
    if (!m) return { ok: false, error: '卡密格式不正确' };
    const raw = Buffer.from(m[1], 'base64url');
    if (raw.length !== 10) return { ok: false, error: '卡密无效' };
    const payload = raw.subarray(0, 4);
    const sig = raw.subarray(4);
    let expected: Buffer;
    try {
      expected = crypto.createHmac('sha256', getSecret()).update(payload).digest().subarray(0, 6);
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '服务未配置' };
    }
    if (sig.length !== expected.length || !crypto.timingSafeEqual(sig, expected)) {
      return { ok: false, error: '卡密无效' };
    }
    const plan = PLAN_BY_CODE[payload[0]];
    if (!plan) return { ok: false, error: '卡密无效' };
    return { ok: true, plan };
  }

  return { ok: false, error: '卡密格式不正确' };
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
