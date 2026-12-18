#!/usr/bin/env python3
"""重新生成 public/bead.html。

源文件：工作区 pindou-tool/dongqing/bead.html（冬青公开的拼豆图纸生成器单文件页面）
处理：
  1. 在 </head> 前注入 PWA manifest / theme-color / apple-touch-icon 标签；
  2. 在 </body> 前注入卡密门禁脚本 scripts/dongqing-card-gate.js；
输出：public/bead.html
"""
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
SRC = ROOT.parent / 'dongqing' / 'bead.html'
OUT = ROOT / 'public' / 'bead.html'
GATE = BASE / 'dongqing-card-gate.js'

PWA_TAGS = (
    '<link rel="manifest" href="/manifest-bead.webmanifest">\n'
    '<meta name="theme-color" content="#145fcf">\n'
    '<meta name="mobile-web-app-capable" content="yes">\n'
    '<meta name="apple-mobile-web-app-capable" content="yes">\n'
    '<meta name="apple-mobile-web-app-status-bar-style" content="default">\n'
    '<meta name="apple-mobile-web-app-title" content="拼豆图纸">\n'
    '<link rel="apple-touch-icon" href="/icon-192x192.png">\n'
    '<link rel="icon" type="image/png" href="/icon-192x192.png">\n'
)


def main() -> None:
    html = SRC.read_text(encoding='utf-8')
    gate = GATE.read_text(encoding='utf-8')

    if 'manifest-bead.webmanifest' not in html.split('</head>')[0]:
        html = html.replace('</head>', PWA_TAGS + '</head>', 1)

    if 'cardGateBtn' not in html:
        html = html.replace('</body>', '<script>\n' + gate + '\n</script>\n</body>', 1)

    OUT.write_text(html, encoding='utf-8')
    print('written', OUT, len(html), 'chars')


if __name__ == '__main__':
    main()
