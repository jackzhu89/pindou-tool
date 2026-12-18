# 部署与运营说明（修改版）

本仓库基于 [Zippland/perler-beads](https://github.com/Zippland/perler-beads)（七卡瓦 拼豆底稿生成器，AGPL-3.0）修改，
新增了「卡密激活门禁」：未输入卡密时可以上传图片、生成图纸、预览，但**下载图纸 / 采购清单 / 进入专注模式**会被拦截，输入有效卡密激活后解锁。

> 许可：AGPL-3.0（见根目录 `LICENSE`）。修改版部署上线后，须在页面提供修改后完整源码的获取方式（页脚「查看源码」链接，由环境变量 `NEXT_PUBLIC_SOURCE_URL` 控制）。

## 1. 本地开发

```bash
pnpm install
# 复制环境变量文件并填写
cp .env.example .env.local
# 生成一个密钥填进 .env.local 的 CARD_SECRET（至少 16 位）
pnpm dev
```

访问 http://localhost:3000

## 2. 生成卡密

卡密是离线生成的（HMAC 签名），不依赖数据库。**生成卡密用的 `CARD_SECRET` 必须和部署环境里配置的一字不差。**

```bash
# 1 天卡（1.8 元档）
CARD_SECRET="<与部署环境一致的密钥>" node scripts/gen-cards.mjs --plan d1 --count 50

# 7 天卡（6.6 元档）
CARD_SECRET="<与部署环境一致的密钥>" node scripts/gen-cards.mjs --plan d7 --count 30

# 永久卡（9.9 元档）
CARD_SECRET="<与部署环境一致的密钥>" node scripts/gen-cards.mjs --plan life --count 20

# 保存成文件（方便复制到闲鱼发货话术）
CARD_SECRET="<密钥>" node scripts/gen-cards.mjs --plan d1 --count 50 --out d1-cards.txt
```

卡密格式：`PD1C.xxxxx.yyyyy`，每张卡密自包含「套餐类型 + 随机数 + 签名」。
有效期**从买家激活那一刻开始计算**：1 天卡激活后 24 小时失效，7 天卡 7 天，永久卡永不过期。

## 3. 部署到 Vercel（免费）

1. 把本仓库推送到你的 GitHub **公开仓库**（AGPL 要求公开源码）。
2. Vercel 用 GitHub 登录 → Add New → Project → 选择该仓库 → Import。
3. 在 Environment Variables 里加两条（Production + Preview 都勾上）：
   - `CARD_SECRET` = 你生成卡密用的密钥（至少 16 位随机字符）
   - `NEXT_PUBLIC_SOURCE_URL` = 你的 GitHub 仓库地址，例如 `https://github.com/你的用户名/pindou-tool`
4. 点 Deploy，等一分钟，得到 `https://xxx.vercel.app` 网址（国内访问速度一般；想稳定可绑定自己的域名，或在 Cloudflare 套一下）。
5. 打开网址验证：右上角应显示「输入卡密解锁下载」；未激活时点「下载拼豆图纸」会弹出激活框。

> 说明：本改造版依赖服务端接口 `/api/card` 校验卡密，部署在 Vercel 的 Node.js Serverless 即可，无需数据库。

## 4. 闲鱼发货流程

1. 买家拍下对应档位；
2. 你从 `gen-cards.mjs` 生成的清单里取一张**未用过的**卡密，按此模板发送（闲鱼对话/自动发货均可）：

   ```
   【拼豆图纸生成器 · 使用卡密】
   网址：https://你的网址
   卡密：PD1C.xxxxx.yyyyy

   使用方法：打开网址 → 点右上角「输入卡密解锁下载」→ 粘贴卡密 → 激活
   激活后请刷新页面，即可下载图纸 / 采购清单 / 进入专注模式。
   有效期从激活时开始计算（1天 / 7天 / 永久），卡密仅限本人使用。
   ```

3. 提醒买家不要公开卡密；卡密激活后才开始计时。

## 5. 已知限制（MVP）

- 卡密不做服务端「一码一用」记录：同一卡密理论上可在多台设备激活。
  如果之后要防分享，可加一个 KV（如 Upstash Redis/Cloudflare KV）记录首次激活时间并限制设备数。
- 门禁在前端+接口层，防普通用户足够；专业用户可通过浏览器调试绕过。
- 未激活用户仍可上传图片、生成和预览图纸（只是不能下载/进入专注模式）——这本身就是卖点：先体验再买。

## 6. 合规提醒

- 保留 `LICENSE`（AGPL-3.0）和原作者署名；
- 页面页脚已注明「基于 七卡瓦 / Zippland 的拼豆底稿生成器（AGPL-3.0）修改，按 AGPL-3.0 公开源码」；
- 你的修改版仓库必须公开，且购买页面/商品页面不得宣称「原创/独家」；
- 闲鱼商品页请注明「虚拟商品 · 使用权限卡密，非源码售卖」，避免纠纷。
