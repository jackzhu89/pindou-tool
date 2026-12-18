#!/usr/bin/env node
/**
 * 批量生成卡密脚本
 *
 * 用法：
 *   CARD_SECRET="你的密钥" node scripts/gen-cards.mjs --plan d1 --count 20
 *   CARD_SECRET="你的密钥" node scripts/gen-cards.mjs --plan d7 --count 10 --out d7-cards.txt
 *   CARD_SECRET="你的密钥" node scripts/gen-cards.mjs --plan life --count 5
 *
 * --plan  ：d1 = 1 天，d7 = 7 天，life = 永久
 * --count ：数量（1-1000）
 * --out   ：把卡密逐行写入文件（可选；不写则打印到终端）
 * 卡密格式：PD1.xxxxxxxxxxxxxx（18 个字符，短码）
 *
 * 注意：CARD_SECRET 必须与部署环境（如 Vercel 环境变量）里配置的完全一致。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';

const args = process.argv.slice(2);

function getArg(name, fallback) {
  const index = args.indexOf(`--${name}`);
  if (index >= 0 && args[index + 1] && !args[index + 1].startsWith('--')) {
    return args[index + 1];
  }
  return fallback;
}

const PLANS = new Set(['d1', 'd7', 'life']);

const secret = process.env.CARD_SECRET;
if (!secret || secret.length < 16) {
  console.error('错误：请先设置环境变量 CARD_SECRET（至少 16 位随机字符），并且要和部署环境里的值一致。');
  console.error('示例：CARD_SECRET="<你的密钥>" node scripts/gen-cards.mjs --plan d1 --count 10');
  process.exit(1);
}

const plan = getArg('plan', 'd1');
if (!PLANS.has(plan)) {
  console.error('错误：--plan 只能是 d1（1天）/ d7（7天）/ life（永久）');
  process.exit(1);
}

const count = Math.max(1, Math.min(1000, parseInt(getArg('count', '1'), 10) || 1));
const out = getArg('out', '');

// 短卡密：PD1. + base64url(4 字节 payload + 6 字节 HMAC 截断) = 18 个字符
// payload = [套餐码 1 字节, 随机数 3 字节]；套餐码：1=d1，2=d7，3=life
const PLAN_CODE = { d1: 1, d7: 2, life: 3 };

function makeCard() {
  const payload = Buffer.concat([Buffer.from([PLAN_CODE[plan]]), crypto.randomBytes(3)]);
  const sig = crypto.createHmac('sha256', secret).update(payload).digest().subarray(0, 6);
  return 'PD1.' + Buffer.concat([payload, sig]).toString('base64url');
}

const codes = [];
for (let i = 0; i < count; i++) {
  codes.push(makeCard());
}

if (out) {
  fs.writeFileSync(out, codes.join('\n') + '\n', 'utf8');
  console.log(`已生成 ${count} 张「${plan}」卡密，写入 ${out}`);
} else {
  console.log(codes.join('\n'));
}
