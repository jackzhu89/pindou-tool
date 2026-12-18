/* 拼豆图纸生成器（冬青版）卡密门禁注入脚本
 * 由构建脚本 scripts/build_bead_page.py 内联到 public/bead.html 末尾。
 * 与 /api/card 配套：卡密格式 PD1C.<payload>.<hmac>，激活后 token 前缀 PD1T。
 */
(function () {
  'use strict';
  var KEY = 'pindou_card_token';
  var PLANS = { d1: '1 天', d7: '7 天', life: '永久' };

  function b64urlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    var bin = atob(str);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function readSession() {
    try {
      var token = localStorage.getItem(KEY);
      if (!token) return null;
      var parts = token.split('.');
      if (parts.length !== 3 || parts[0] !== 'PD1T') {
        localStorage.removeItem(KEY);
        return null;
      }
      var data = JSON.parse(b64urlDecode(parts[1]));
      var plan = data.p;
      if (!PLANS[plan]) return null;
      var exp = typeof data.e === 'number' ? data.e : 0;
      if (plan !== 'life' && exp > 0 && Date.now() > exp) {
        localStorage.removeItem(KEY);
        return null;
      }
      return { plan: plan, exp: exp, label: PLANS[plan] };
    } catch (e) {
      return null;
    }
  }

  function remain(exp) {
    if (!exp) return '永久有效';
    var ms = exp - Date.now();
    if (ms <= 0) return '已过期';
    var mins = Math.ceil(ms / 60000);
    var d = Math.floor(mins / 1440);
    var h = Math.floor((mins % 1440) / 60);
    var m = mins % 60;
    if (d > 0) return d + ' 天 ' + h + ' 小时';
    if (h > 0) return h + ' 小时 ' + m + ' 分钟';
    return m + ' 分钟';
  }

  function $(sel) {
    return document.querySelector(sel);
  }

  // ---------- 样式 ----------
  var style = document.createElement('style');
  style.textContent = [
    '#cardGateBtn{border:0;border-radius:999px;padding:9px 14px;font-size:13px;font-weight:600;cursor:pointer;color:#fff;white-space:nowrap;font-family:inherit}',
    '.cardMask{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(8,18,35,.55);padding:16px}',
    '.cardBox{width:100%;max-width:380px;background:#fff;border-radius:18px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,.25);font:14px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#13253e}',
    '.cardBox h3{margin:0 0 6px;font-size:17px}',
    '.cardBox p{margin:0 0 12px;color:#6b7a90;font-size:12.5px}',
    '.cardBox textarea{width:100%;height:76px;box-sizing:border-box;border:1px solid #d6deea;border-radius:10px;padding:8px 10px;font:12px/1.5 ui-monospace,Menlo,monospace;resize:none;word-break:break-all;color:#13253e}',
    '.cardErr{color:#d23b3b;font-size:12px;min-height:18px;margin-top:6px}',
    '.cardRow{display:flex;gap:10px;margin-top:10px}',
    '.cardRow button{flex:1;border:0;border-radius:10px;padding:10px 0;font-size:14px;font-weight:600;cursor:pointer;font-family:inherit}',
    '#cardCancel{background:#eef2f8;color:#3c4a60}',
    '#cardSubmit{background:#145fcf;color:#fff}',
    '#cardSubmit:disabled{opacity:.6}',
    '.cardFoot{font-size:11px;color:#93a0b4;margin-top:10px}',
    '.cardGateShort{display:none}',
    '@media(max-width:860px){.head{flex-wrap:wrap!important}.actions{flex-wrap:wrap!important;justify-content:flex-end}.identity{min-width:0}}',
    '@media(max-width:700px){#cardGateBtn{padding:6px 10px!important;font-size:12px!important}.cardGateLong{display:none}.cardGateShort{display:inline}}',
    'iframe#nl-hud-frame,iframe#nl-badge-frame{display:none!important;visibility:hidden!important;pointer-events:none!important;opacity:0!important;width:0!important;height:0!important}'
  ].join('\n');
  document.head.appendChild(style);

  // ---------- 状态按钮（放进 header .actions 最前面） ----------
  var gateBtn = document.createElement('button');
  gateBtn.id = 'cardGateBtn';
  gateBtn.type = 'button';
  gateBtn.title = '点击输入卡密';
  gateBtn.innerHTML = '<span class="cardGateLong"></span><span class="cardGateShort"></span>';
  var gateLong = gateBtn.querySelector('.cardGateLong');
  var gateShort = gateBtn.querySelector('.cardGateShort');
  var actions = $('.actions');
  if (actions) actions.insertBefore(gateBtn, actions.firstChild);
  else document.body.appendChild(gateBtn);

  // ---------- 激活弹窗 ----------
  var mask = document.createElement('div');
  mask.className = 'cardMask';
  mask.innerHTML =
    '<div class="cardBox" role="dialog" aria-modal="true">' +
    '<h3>输入卡密激活</h3>' +
    '<p>在闲鱼下单后获得卡密，粘贴到下方激活。激活后即可下载图纸、导出备豆清单和分板打印（1 天 / 7 天 / 永久，从激活时开始计时）。</p>' +
    '<textarea id="cardInput" placeholder="粘贴卡密（PD1C. 开头）" autocomplete="off" spellcheck="false"></textarea>' +
    '<div class="cardErr" id="cardErr"></div>' +
    '<div class="cardRow"><button type="button" id="cardCancel">取消</button><button type="button" id="cardSubmit">激活</button></div>' +
    '<div class="cardFoot">卡密仅限本人使用，请勿分享他人。</div>' +
    '</div>';
  document.body.appendChild(mask);

  var input = mask.querySelector('#cardInput');
  var errEl = mask.querySelector('#cardErr');
  var submitBtn = mask.querySelector('#cardSubmit');

  function refreshBtn() {
    var s = readSession();
    if (s) {
      var full = '已激活 · ' + s.label + ' · ' + remain(s.exp);
      gateLong.textContent = full;
      gateShort.textContent = '已激活';
      gateBtn.title = full;
      gateBtn.style.background = '#12a05c';
      gateBtn.style.boxShadow = '0 6px 16px rgba(18,160,92,.3)';
    } else {
      gateLong.textContent = '输入卡密解锁下载';
      gateShort.textContent = '输入卡密';
      gateBtn.title = '点击输入卡密';
      gateBtn.style.background = '#ffb020';
      gateBtn.style.boxShadow = '0 6px 16px rgba(255,176,32,.35)';
    }
  }

  function openMask() {
    errEl.textContent = '';
    input.value = '';
    mask.style.display = 'flex';
    setTimeout(function () { input.focus(); }, 50);
  }
  function closeMask() {
    mask.style.display = 'none';
  }
  function requireActive() {
    if (readSession()) return true;
    openMask();
    return false;
  }

  gateBtn.addEventListener('click', openMask);
  mask.querySelector('#cardCancel').addEventListener('click', closeMask);
  mask.addEventListener('click', function (e) { if (e.target === mask) closeMask(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mask.style.display === 'flex') closeMask();
  });

  submitBtn.addEventListener('click', function () {
    var code = input.value.trim();
    if (!code) { errEl.textContent = '请输入卡密'; return; }
    submitBtn.disabled = true;
    submitBtn.textContent = '激活中…';
    errEl.textContent = '';
    fetch('/api/card', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code })
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          return { ok: r.ok, data: d };
        });
      })
      .then(function (res) {
        if (!res.ok || !res.data.ok || !res.data.token) {
          errEl.textContent = (res.data && res.data.error) || '激活失败，请检查卡密';
          return;
        }
        localStorage.setItem(KEY, res.data.token);
        if (!readSession()) { errEl.textContent = '激活数据异常，请重试'; return; }
        refreshBtn();
        closeMask();
      })
      .catch(function () { errEl.textContent = '网络异常，请检查网络后重试'; })
      .then(function () { submitBtn.disabled = false; submitBtn.textContent = '激活'; });
  });

  // ---------- 拦截导出 / 下载 / 打印 ----------
  function guard(el) {
    if (!el) return;
    var old = el.onclick;
    el.onclick = function (e) {
      if (!requireActive()) {
        if (e) e.preventDefault();
        return false;
      }
      if (typeof old === 'function') return old.call(this, e);
    };
  }
  guard(document.getElementById('download'));
  guard(document.getElementById('exportPaper'));
  guard(document.getElementById('exportBeads'));
  guard(document.getElementById('exportList'));
  guard(document.getElementById('print'));
  guard(document.getElementById('moreFiles'));

  // 隐藏「下载源码」按钮（避免把买家引到作者原始源码页）；保留 X 主页署名
  var src = document.getElementById('source');
  if (src) src.remove();

  // 右键图片/下载区拦截
  document.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.closest && e.target.closest('.downloads, #download')) {
      if (!readSession()) { e.preventDefault(); openMask(); }
    }
  });

  refreshBtn();
  setInterval(refreshBtn, 30000);

  // ---------- PWA：安装按钮 + 离线缓存 ----------
  var standalone =
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
  var deferredPrompt = null;
  var installBtn = document.createElement('button');
  installBtn.id = 'cardInstallBtn';
  installBtn.type = 'button';
  installBtn.innerHTML = '<span style="font-size:16px;line-height:1">↓</span><span>安装应用</span>';
  installBtn.style.cssText = [
    'position:fixed', 'right:16px', 'bottom:18px', 'z-index:9998', 'display:none',
    'align-items:center', 'gap:8px', 'padding:12px 18px', 'border:0', 'border-radius:999px',
    'background:linear-gradient(135deg,#a855f7,#3b82f6)', 'color:#fff', 'font-size:15px',
    'font-weight:600', 'box-shadow:0 10px 24px rgba(59,130,246,.35)', 'cursor:pointer',
    'font-family:inherit'
  ].join(';');
  document.body.appendChild(installBtn);

  function showInstall() {
    if (!standalone) installBtn.style.display = 'inline-flex';
  }
  function hideInstall() {
    installBtn.style.display = 'none';
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showInstall();
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    hideInstall();
  });
  installBtn.addEventListener('click', function () {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        hideInstall();
      });
      return;
    }
    var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
      alert('添加到主屏幕：点浏览器底部「分享」按钮，再选「添加到主屏幕」。');
    } else {
      alert('当前浏览器不支持一键安装，请在浏览器菜单里选「添加到主屏幕」或「安装应用」。');
    }
  });
  if (!standalone) showInstall();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw-bead.js').catch(function () {});
    });
  }

  // ---------- 移除 Netlify 免费计划强制注入的 HUD 推广徽章/卡片 ----------
  function purgeNetlifyHud() {
    var frames = document.querySelectorAll('#nl-hud-frame, #nl-badge-frame');
    for (var i = 0; i < frames.length; i++) frames[i].remove();
    var scripts = document.querySelectorAll('script[data-nf-variant]');
    for (var j = 0; j < scripts.length; j++) scripts[j].remove();
  }
  purgeNetlifyHud();
  new MutationObserver(purgeNetlifyHud).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  setInterval(purgeNetlifyHud, 1500);
})();
