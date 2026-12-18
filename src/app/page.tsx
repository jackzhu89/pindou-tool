import { redirect } from 'next/navigation';

export default function Home() {
  // 首页使用冬青公开的拼豆图纸生成器单文件页面（已注入卡密门禁），
  // 源文件见 public/bead.html，门禁脚本见 scripts/dongqing-card-gate.js。
  redirect('/bead.html');
}
