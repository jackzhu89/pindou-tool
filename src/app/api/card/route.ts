import { NextResponse } from 'next/server';
import { issueToken, PLAN_LABEL, verifyCard } from '@/lib/card';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: '请求格式错误' }, { status: 400 });
    }

    const code =
      body && typeof body === 'object' && typeof (body as { code?: unknown }).code === 'string'
        ? (body as { code: string }).code.trim()
        : '';

    if (!code) {
      return NextResponse.json({ ok: false, error: '请输入卡密' }, { status: 400 });
    }

    const result = verifyCard(code);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      plan: result.plan,
      label: PLAN_LABEL[result.plan],
      token: issueToken(result.plan),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('CARD_SECRET')) {
      return NextResponse.json(
        { ok: false, error: '服务未配置卡密密钥，请联系卖家' },
        { status: 500 }
      );
    }
    return NextResponse.json({ ok: false, error: '服务异常，请稍后重试' }, { status: 500 });
  }
}
