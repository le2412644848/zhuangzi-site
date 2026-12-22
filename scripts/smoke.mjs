// 构建产物的无头浏览器冒烟：用真实 Chrome 打开 out/，断言
//   - 首页 / 篇章 / 概念 / 搜索 / 404 / 离线页都能渲染出预期内容
//   - 全程无控制台报错、无未捕获异常、无 CSP 违规、无失败的同源请求
//   - 客户端路由可用（点击站内链接不整页刷新）
//   - Service Worker 注册成功；断网后访问过的页面仍可打开，未访问的落到离线页
//
// 零依赖：Node 22 自带 WebSocket，直接说 Chrome DevTools Protocol。
// 自带的静态服务器会套用 out/_headers 里 `/*` 的响应头（含 CSP），
// 这样 header 策略与每页 <meta> 策略的叠加效果和线上一致。
//
// 用法：node scripts/smoke.mjs        （需先 npm run build）
//       CHROME_PATH=/path/to/chrome node scripts/smoke.mjs
//       npm run smoke -- --replay-home  （仅首个文档按原始 HTTP 响应回放，排查本机代理改写）
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const OUT = join(process.cwd(), "out");
const CHAPTER = "/chapters/01-xiaoyao-you/";
const RENJIAN = "/chapters/04-renjian-shi/";
const CONCEPT = "/concepts/dao/";
const STEP_TIMEOUT_MS = 20_000;

if (!existsSync(join(OUT, "index.html"))) {
  console.error("out/ 不存在，请先 npm run build");
  process.exit(1);
}

// ── 静态服务器 ──────────────────────────────────────────
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

/** 取 _headers 中 `/*` 规则块的响应头（冒烟只关心全站安全头） */
function globalHeaders() {
  const path = join(OUT, "_headers");
  if (!existsSync(path)) return {};
  const headers = {};
  let inGlobal = false;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      inGlobal = line.trim() === "/*";
      continue;
    }
    if (!inGlobal) continue;
    const i = line.indexOf(":");
    if (i < 0) continue;
    const name = line.slice(0, i).trim();
    // HSTS / 强制升级 https 在 http://127.0.0.1 上没有意义，且会干扰本地请求
    if (/^strict-transport-security$/i.test(name)) continue;
    headers[name] = line
      .slice(i + 1)
      .trim()
      .replace(/;\s*upgrade-insecure-requests/i, "");
  }
  return headers;
}

function startServer() {
  const extra = globalHeaders();
  const server = createServer((req, res) => {
    let pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = normalize(join(OUT, pathname));
    if (!file.startsWith(OUT)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    let status = 200;
    if (!existsSync(file)) {
      file = join(OUT, "404.html");
      status = 404;
    }
    res.writeHead(status, {
      ...extra,
      "Content-Type": MIME[extname(file)] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ── Chrome + CDP ────────────────────────────────────────
function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    join(process.env.HOME ?? "", ".local/bin/google-chrome"),
  ];
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error("找不到 Chrome，请设置 CHROME_PATH");
  return found;
}

async function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), "zz-smoke-"));
  const proc = spawn(
    findChrome(),
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--window-size=1280,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw new Error("Chrome 未能启动");
  const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error("无法连接 Chrome DevTools"));
  });
  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id !== undefined) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p?.reject(new Error(`${p.method}: ${msg.error.message}`));
      else p?.resolve(msg.result);
    } else {
      for (const fn of listeners) fn(msg);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject, method });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const close = () => {
    try {
      ws.close();
    } catch {
      // 已断开
    }
    proc.kill();
    // Chrome 退出后才能删 profile；删不掉不影响结果
    setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500).unref();
  };
  return { send, listeners, close };
}

// ── 断言工具 ────────────────────────────────────────────
const problems = [];
let current = "";
let offline = false;
const fail = (message) => problems.push(`[${current}] ${message}`);

async function openTab(chrome, base, browserContextId) {
  const { targetId } = await chrome.send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await chrome.send("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (method, params) => chrome.send(method, params, sessionId);

  const listen = (msg) => {
    if (msg.sessionId !== sessionId) return;
    const p = msg.params;
    if (msg.method === "Runtime.exceptionThrown") {
      fail(`未捕获异常: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`);
    } else if (msg.method === "Runtime.consoleAPICalled" && p.type === "error") {
      fail(`console.error: ${p.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300)}`);
    } else if (msg.method === "Log.entryAdded" && p.entry.level === "error") {
      // 断网阶段的网络失败是预期行为；CSP 违规（source=security）任何时候都算失败
      if (offline && p.entry.source === "network") return;
      fail(`浏览器报错(${p.entry.source}): ${p.entry.text.slice(0, 300)} ${p.entry.url ?? ""}`);
    } else if (msg.method === "Runtime.bindingCalled" && p.name === "__smokeCsp") {
      fail(`CSP 违规: ${p.payload}`);
    }
  };
  chrome.listeners.add(listen);
  await cdp("Runtime.enable");
  await cdp("Log.enable");
  await cdp("Page.enable");
  await cdp("Runtime.addBinding", { name: "__smokeCsp" });
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `document.addEventListener("securitypolicyviolation", (e) =>
      window.__smokeCsp(e.violatedDirective + " ← " + (e.blockedURI || "inline") + " " + (e.sample || "")));`,
  });

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await cdp("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const waitFor = async (expression, what) => {
    const deadline = Date.now() + STEP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      try {
        if (await evaluate(expression)) return true;
      } catch {
        // 导航途中执行上下文被销毁，重试即可
      }
      await sleep(100);
    }
    fail(`超时未满足：${what}`);
    return false;
  };
  const goto = async (path, name = path) => {
    current = name;
    await cdp("Page.navigate", { url: base + path });
    await waitFor(`document.readyState === "complete" && location.pathname === ${JSON.stringify(new URL(path, base).pathname)}`, "页面加载完成");
  };
  const close = async () => {
    await chrome.send("Target.closeTarget", { targetId });
    chrome.listeners.delete(listen);
  };
  return { sessionId, cdp, evaluate, waitFor, goto, close };
}

async function concurrentNotes(chrome, base, first) {
  const ids = ["03-yangsheng-zhu-t4", "19-dasheng-t6"];
  const editor = `document.querySelector(".desk-note textarea:enabled")`;
  const save = `document.querySelector(".desk-note .ink-action:enabled")`;
  await first.goto(`/desk/?p=${ids.join(",")}`, current);
  await first.waitFor(`!!${editor}`, "甲卷可写");
  const second = await openTab(chrome, base);
  try {
    await second.goto(`/desk/?p=${ids.toReversed().join(",")}`, current);
    await second.waitFor(`!!${editor}`, "乙卷逆序打开同一组段落");
    const tabs = [first, second];
    const stamp = Date.now();
    const expected = [];
    // 仅固定两个测试文档的落款时间；两边都写好草稿后再同时按保存。
    for (let round = 1; round <= 6; round++) {
      const texts = [`甲稿${round}`, `乙稿${round}`];
      expected.push(...texts);
      await Promise.all(tabs.map(async (tab, i) => {
        await tab.evaluate(`Date.now = () => ${stamp}; ${editor}.select()`);
        await tab.cdp("Input.insertText", { text: texts[i] });
        await tab.waitFor(`!!${save} && ${editor}.value === "${texts[i]}"`, `${texts[i]} 已写入输入框`);
      }));
      await Promise.all(tabs.map((tab) => tab.evaluate(`${save}.click()`)));
      const saved = await Promise.all(tabs.map((tab) => tab.waitFor(
        `document.querySelector(".desk-note [role=status]")?.textContent.includes("已存入")`, `第 ${round} 轮保存完成`)));
      if (!saved.every(Boolean)) return;
    }
    await first.cdp("Page.bringToFront");
    await first.goto("/bookmarks/#comparisons", current);
    const article = `document.querySelector('section[aria-label="我的对读札记"] article')`;
    await first.waitFor(`!!${article}`, "从书斋重开共同札记");
    const displayed = await first.evaluate(`[${article}.querySelector("p").textContent,
      ...[...${article}.querySelectorAll("blockquote")].map(b => b.lastChild.textContent)]`);
    const all = expected.sort().join("|");
    if (displayed.sort().join("|") !== all) fail(`书斋应有 12 份不同稿件，实际为 ${displayed.join("、")}`);

    const button = (name) => `[...document.querySelectorAll(".bookroom button")].find(b => b.textContent.includes("${name}"))`;
    await first.evaluate(`${button("跨端同步码")}.click()`);
    await first.waitFor(`!!${button("生成同步码")}`, "同步面板展开");
    await first.evaluate(`${button("生成同步码")}.click()`);
    await first.waitFor(`!!document.querySelector(".bookroom textarea[readonly]")?.value`, "书斋生成同步码");
    const code = await first.evaluate(`document.querySelector(".bookroom textarea[readonly]").value`);
    const backup = JSON.parse(Buffer.from(code.replace(/^ZZSYNC1:/, ""), "base64").toString("utf8"));
    const note = backup.desk[ids.join(",")];
    const drafts = [note, ...(note.previous ?? [])];
    if (drafts.some((d) => d.createdAt !== stamp) || drafts.map((d) => d.text).sort().join("|") !== all) {
      fail("同步码未完整保留 12 份同刻稿件及其原落款");
    }
  } finally {
    await second.close();
    await first.cdp("Page.bringToFront");
  }
}

async function editionLookup({ goto, waitFor, evaluate, cdp }, full) {
  const start = `04-renjian-shi-${full ? "t15" : "2"}`;
  const row = `document.getElementById("passage-${start}")`;
  const source = `document.querySelector('.edition-notes a[href*="?find="]')`;
  const progress = `localStorage.getItem("zhuangzi-reading-progress")`;
  const found = `[...(CSS.highlights.get("source-match") ?? [])].join("")`;
  const atQuote = `window.__edition && location.hash === "#passage-04-renjian-shi-t9" &&
    new URL(location.href).searchParams.get("find") === "敢问心斋" && ${found} === "敢问心斋" &&
    !!document.querySelector(".reading-lookup") && document.querySelector("[data-current-passage]")?.id === location.hash.slice(1)`;
  const openNote = async () => {
    await evaluate(`${row}.querySelector("${full ? ".folio-number" : ".tool-disclosure"}").click()`);
    const annotate = `${row}.querySelector('${full ? ".folio-actions button:nth-child(2)" : 'button[aria-label="批注"]'}')`;
    await waitFor(`!!${annotate}`, "段落工具就绪");
    await evaluate(`${annotate}.click()`);
    await waitFor(`!!${row}.querySelector("textarea")`, "打开段落批注");
  };

  await goto(RENJIAN + (full ? "text/" : ""), current);
  await waitFor(`!!${source} && Object.keys(document.querySelector(".site-header a")).some(k => k.startsWith("__reactFiber"))`, "篇首水合");
  await evaluate(`window.__edition = true; document.querySelector('.chapter-toc a[href="#passage-${start}"]').click()`);
  await waitFor(`JSON.parse(${progress} || "{}")["04-renjian-shi${full ? "::text" : ""}"]?.passageId === "${start}"`, "先在目录选定通读位置");
  await openNote();
  await evaluate(`${row}.querySelector("textarea").focus({ preventScroll: true })`);
  await cdp("Input.insertText", { text: "问斋未定稿" });
  const saved = await evaluate(progress);
  const top = await evaluate(`document.querySelector(".edition-notes summary").click();
    ${source}.scrollIntoView({ block: "center", behavior: "instant" }); ${source}.getBoundingClientRect().top`);
  await sleep(450); // 覆盖普通阅读的进度防抖时间，篇首露出第一段不算续读。
  await evaluate(`${source}.click()`);
  await waitFor(atQuote, "从版本说明直接查到第九段问句");
  await evaluate(`history.back()`);
  await waitFor(`location.hash === "#passage-${start}" && !document.querySelector(".reading-lookup") &&
    !${found} && document.activeElement === ${source} && Math.abs(${source}.getBoundingClientRect().top - ${top}) <= 2`, "后退回到版本说明原链接而非旧段号");
  if (!full) await openNote();
  await waitFor(`${row}.querySelector("textarea")?.value === "问斋未定稿" &&
    !JSON.stringify(history.state).includes("问斋未定稿") && !(localStorage.getItem("zhuangzi-annotations") ?? "").includes("问斋未定稿")`, "草稿回到原读本，不写入历史或书斋");
  await evaluate(`history.forward()`);
  await waitFor(atQuote, "前进重新标亮问句");
  await sleep(450);
  if (await evaluate(progress) !== saved) fail("查阅或返回时改动了书签或研读日期");
}

async function offlineFirstInk({ evaluate, waitFor, cdp }) {
  await evaluate(`{
    const terms = [...document.querySelectorAll("#passage-04-renjian-shi-t9 .original-text [data-slip]")].filter(e => e.textContent === "心斋");
    const range = document.createRange();
    range.selectNodeContents(terms[1]);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }`);
  const ink = `document.querySelector('.selection-tools button[title*="存入书斋"]')`;
  await waitFor(`!!${ink}`, "离线首次划词");
  await evaluate(`${ink}.click(); getSelection().removeAllRanges()`);
  await waitFor(`[...(CSS.highlights.get("reader-ink") ?? [])].join("") === "心斋"`, "离线圈点独立显示");
  await cdp("Page.reload");
  await waitFor(`!window.__edition && [...(CSS.highlights.get("source-match") ?? [])].join("") === "敢问心斋"`, "断网刷新后仍查阅原句");
  await evaluate(`document.querySelector('[aria-label="切换到繁体字形"]').click()`);
  await waitFor(`(() => {
    const ranges = [...(CSS.highlights.get("reader-ink") ?? [])];
    return [...(CSS.highlights.get("source-match") ?? [])].join("") === "敢問心齋" && ranges.join("") === "心齋" &&
      ranges[0].startContainer.parentElement === [...document.querySelectorAll("#passage-04-renjian-shi-t9 .original-text [data-slip]")].filter(e => e.textContent === "心齋")[1];
  })()`, "断网首次切繁体，圈点仍在三处心斋中的问句");
  await evaluate(`document.querySelector(".reading-lookup").click()`);
  await waitFor(`!location.search && !CSS.highlights.has("source-match") &&
    JSON.parse(localStorage.getItem("zhuangzi-reading-progress"))["04-renjian-shi::text"].passageId === "04-renjian-shi-t9"`, "主动通读才改到第九段");
}

async function offlineFirstSearch(tab) {
  await tab.cdp("Network.enable");
  await tab.cdp("Network.setCacheDisabled", { cacheDisabled: true });
  await tab.goto("/search/", current);
  await tab.waitFor(`document.querySelectorAll(".search-starters img").length === 3 &&
    [...document.querySelectorAll(".search-starters img")].every(img => img.naturalWidth > 0)`, "三幅对读小景离线可用");
  await tab.evaluate(`window.__offlineSearch = true; document.querySelector(".collection-search input").focus()`);
  await tab.cdp("Input.insertText", { text: "道" });
  await tab.waitFor(`!!document.querySelector(".collection-search [role=option]")`, "离线首次输入也有题名联想");
  await tab.evaluate(`document.querySelector(".catalog-submit").click()`);
  await tab.waitFor(`window.__offlineSearch && document.querySelectorAll(".term-count").length === 2 &&
    !!document.querySelector('.shelf-ref[href="/concepts/dao/"]')`, "首次查询两种读本及关联概念");
  for (const [scope, count, sections] of [["study", "62 次", "39 节"], ["full", "359 次", "201 段"]]) {
    await tab.evaluate(`document.querySelector('.search-controls nav a[href*="scope=${scope}"]').click()`);
    await tab.waitFor(`window.__offlineSearch && new URL(location).searchParams.get("scope") === "${scope}" &&
      document.querySelectorAll(".term-count").length === 1 && document.querySelectorAll(".source-hit").length === 20 &&
      document.querySelector(".term-count").textContent.includes("${count}") &&
      document.querySelector(".term-count").textContent.includes("${sections}")`, `不整页重载，离线查到 ${count}、${sections}`);
  }
}

async function main() {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const chrome = await launchChrome();
  const primary = await openTab(chrome, base);
  const { sessionId, cdp, evaluate, waitFor, goto } = primary;
  // 仅在显式指定时，将测试服务器的首页原样交给 Chrome。保留响应头、页面策略及全部违规监听。
  const replayHome = async () => {
    const response = await fetch(`${base}/`);
    const html = Buffer.from(await response.arrayBuffer());
    if (response.status !== 200 || !html.equals(readFileSync(join(OUT, "index.html")))) {
      throw new Error("测试服务器返回的首页与静态产物不一致");
    }
    const reply = (msg) => {
      if (msg.sessionId !== sessionId || msg.method !== "Fetch.requestPaused") return;
      void cdp("Fetch.fulfillRequest", {
        requestId: msg.params.requestId,
        responseCode: response.status,
        responseHeaders: Array.from(response.headers, ([name, value]) => ({ name, value })),
        body: html.toString("base64"),
      }).catch((err) => fail(`回放失败：${err.message}`));
    };
    chrome.listeners.add(reply);
    try {
      await cdp("Fetch.enable", { patterns: [{ urlPattern: `${base}/`, resourceType: "Document" }] });
      await goto("/", "原始首页响应");
    } finally {
      await cdp("Fetch.disable");
      chrome.listeners.delete(reply);
    }
  };
  const h1 = () => evaluate(`document.querySelector("h1")?.textContent?.trim() ?? ""`);
  // React 给已水合的 DOM 节点挂 __reactFiber$… 属性：以此判断客户端代码真的跑起来了
  const hydrated = () =>
    waitFor(
      `[...document.querySelectorAll("a[href^='/']")].some((el) => Object.keys(el).some((k) => k.startsWith("__reactFiber")))`,
      "React 完成水合",
    );
  const expectH1 = async (re) => {
    const text = await h1();
    if (!re.test(text)) fail(`<h1> 为「${text}」，期望匹配 ${re}`);
  };
  const step = (name) => {
    current = name;
    console.log(`  · ${name}`);
  };

  try {
    // 1. 首页：主题防闪烁脚本必须执行（它是 CSP hash 放行的内联脚本）
    const replay = process.argv.includes("--replay-home");
    step(replay ? "首页（原始 HTTP 响应回放）" : "首页");
    if (replay) await replayHome();
    else await goto("/", "首页");
    await expectH1(/莊子|庄子/);
    await hydrated();
    const themed = await evaluate(
      `document.documentElement.hasAttribute("data-theme") || document.documentElement.style.length > 0 || /theme|dark/.test(document.documentElement.className)`,
    );
    if (!themed) fail("主题内联脚本似乎没有执行（<html> 上没有任何主题标记）");
    const metaCsp = await evaluate(
      `document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content ?? ""`,
    );
    if (!/^script-src 'self'( 'sha256-[A-Za-z0-9+/]{43}=')+$/.test(metaCsp)) fail(`CSP meta 缺失或格式不对: ${metaCsp.slice(0, 120)}`);

    // 2. CSP 确实在生效：运行时插入的内联脚本必须被拦下（否则上面的「无违规」没有意义）
    step("CSP 拦截运行时内联脚本");
    const before = problems.length;
    const executed = await evaluate(`(() => {
      const s = document.createElement("script");
      s.textContent = "window.__smokeInjected = true";
      document.head.appendChild(s);
      return window.__smokeInjected === true;
    })()`);
    await sleep(200);
    const blocked = problems.slice(before).some((p) => p.includes("CSP 违规: script-src-elem ← inline"));
    for (let i = problems.length - 1; i >= before; i--) {
      if (/CSP 违规: script-src-elem ← inline|浏览器报错\(security\): (?:Executing|Refused to execute) inline script/i.test(problems[i])) {
        problems.splice(i, 1);
      }
    }
    if (executed || !blocked) fail("运行时注入的内联脚本没有被 CSP 拦截");

    step("从首页开始阅读：只走客户端路由，准备离线刷新");
    const firstBook = `${CHAPTER}text/`;
    await evaluate(`navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(() => true)`);
    await waitFor(`!!navigator.serviceWorker.controller`, "首页由 SW 接管");
    await evaluate(`window.__firstBook = true; document.querySelector(".reading-actions a").click()`);
    await waitFor(`window.__firstBook && location.pathname === "${firstBook}" &&
      document.querySelectorAll(".text-section").length === 16`, "首页进入全本，不整页加载");
    await waitFor(`(async () => {
      const page = await caches.match("${firstBook}");
      if (!page || !await caches.match("${firstBook}blocks.json") || !await caches.match("${firstBook}slips.json")) return false;
      const doc = new DOMParser().parseFromString(await page.text(), "text/html");
      const assets = [...doc.querySelectorAll('script[src^="/_next/"]:not([nomodule]), link[rel=stylesheet]')];
      return assets.length && (await Promise.all(assets.map(el => caches.match(el.src || el.href)))).every(Boolean);
    })()`, "全本整页、正文块、随文笺和水合资源已缓存");

    // 3. 客户端路由：点站内链接后，window 上的标记还在 = 没有整页刷新
    step("客户端路由 首页 → 篇章目录 → 篇章");
    await goto("/", "客户端路由");
    await hydrated();
    await evaluate(`window.__smokeMarker = 1`);
    await evaluate(`document.querySelector("a[href='/chapters/']").click()`);
    await waitFor(`location.pathname === "/chapters/" && /篇章/.test(document.querySelector("h1")?.textContent ?? "")`, "路由到 /chapters/");
    await evaluate(`document.querySelector("a[href='${CHAPTER}']").click()`);
    await waitFor(`location.pathname === "${CHAPTER}" && /逍遥游/.test(document.querySelector("h1")?.textContent ?? "")`, "路由到篇章页");
    if ((await evaluate(`window.__smokeMarker`)) !== 1) fail("点击站内链接触发了整页刷新，客户端路由不可用");
    await sleep(500);

    // 4. 篇章 / 概念 直接打开
    step("篇章页");
    await goto(CHAPTER, "篇章页");
    await expectH1(/逍遥游/);
    await hydrated();
    if (!(await evaluate(`document.body.innerText.includes("北冥有鱼")`))) fail("篇章正文缺失");

    step("选段精读：展开工具，分栏时自动展开本节译文");
    await evaluate(`document.querySelector(".tool-disclosure").click()`);
    await waitFor(`["收藏","批注","复制","复制段落链接","显示拼音","沉浸阅读","分栏对照","朗读原文"].every(
      label => document.querySelector(".passage-toolbar").querySelector('button[aria-label="' + label + '"]'))
      && !!document.querySelector(".passage-toolbar [aria-haspopup=menu]")`, "八项工具可用");
    await evaluate(`document.querySelector('button[aria-label="分栏对照"]').click()`);
    await waitFor(`document.querySelector(".split-view details.translation-block")?.open
      && document.querySelectorAll(".vertical-content details[open]").length === 1`, "仅展开当前节译文");

    step("全本短段落：目录、滚动位置与续读一致");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 820, deviceScaleFactor: 1, mobile: false });
    const qiwu = "/chapters/02-qiwu-lun/text/";
    const passage = "02-qiwu-lun-t21";
    const atPassage = `document.querySelector("[data-current-passage]")?.id === "passage-${passage}"
      && JSON.parse(localStorage.getItem("zhuangzi-reading-progress") || "{}")["02-qiwu-lun::text"]?.passageId === "${passage}"`;
    await goto(qiwu);
    await hydrated();
    await evaluate(`document.querySelector('.chapter-toc a[href="#passage-${passage}"]').click()`);
    await waitFor(atPassage, "短段落没有被同屏的下一段抢走");
    await waitFor(`(() => {
      const item = document.querySelector('.toc-list a[aria-current="location"]');
      if (item?.hash !== "#passage-${passage}") return false;
      const list = item.parentElement.getBoundingClientRect();
      const row = item.getBoundingClientRect();
      return row.height > 0 && row.top >= list.top && row.bottom <= list.bottom;
    })()`, "长篇目录中可见当前段号");
    // 走站内导航才能覆盖正文卸载与 ResizeObserver 回调竞态，整页加载会销毁旧的执行上下文。
    await evaluate(`document.querySelector(".reader-nav a[href='/chapters/']").click()`);
    await waitFor(`location.pathname === "/chapters/" && !!document.querySelector(".catalog-entry")`, "离篇回到目录");
    await evaluate(`history.back()`);
    await waitFor(atPassage, "浏览器后退恢复原段");
    await evaluate(`document.querySelector(".site-header .site-brand").click()`);
    await waitFor(`location.pathname === "/" && document.querySelector(".reading-actions a")?.pathname === "${qiwu}"`, "首页续读进入全本");
    step("查一处出处，不替换通读位置和研读日期");
    const shelf = await evaluate(`localStorage.getItem("zhuangzi-reading-progress")`);
    await evaluate(`document.querySelector(".frontispiece-quote a").click()`);
    await waitFor(`location.hash === "#passage-02-qiwu-lun-t17" && !!document.querySelector(".reading-lookup")`, "名句只查阅第 17 段");
    await evaluate(`history.back()`);
    await waitFor(`location.pathname === "/" && document.querySelector(".reading-actions a")?.pathname === "${qiwu}"`, "回到续读入口");
    if (await evaluate(`localStorage.getItem("zhuangzi-reading-progress")`) !== shelf) fail("查阅改动了通读书签");
    await evaluate(`document.querySelector(".reading-actions a").click()`);
    await waitFor(atPassage, "恢复《齐物论》第 21 段");

    step("竖排换屏：卷轴、段号和续读点仍指向同一段");
    const toggleVertical = () => evaluate(`document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "m", bubbles: true }))`);
    await toggleVertical();
    await waitFor(`document.documentElement.classList.contains("vertical-mode")`, "进入竖排");
    for (const [width, height] of [[390, 844], [1440, 720]]) {
      await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await waitFor(`innerWidth === ${width} && ${atPassage} && (() => {
        const roll = document.querySelector(".vertical-content").getBoundingClientRect();
        const row = document.getElementById("passage-${passage}").getBoundingClientRect();
        return row.left >= roll.left && row.right <= roll.right;
      })()`, `${width}px 竖排重排后第 21 段仍在卷内`);
    }
    await toggleVertical();
    await waitFor(`!document.documentElement.classList.contains("vertical-mode") && ${atPassage}`, "返回横排仍在第 21 段");
    step("从精读版本说明查全本，保留草稿和两个读本的书签");
    await editionLookup(primary, false);
    await cdp("Emulation.clearDeviceMetricsOverride");

    step("问读：先问后答，按引句回到《山木》");
    await goto("/reading-routes/wuyong/");
    await hydrated();
    if (await evaluate(`document.querySelector(".question-reply").open`)) fail("庄子的回答不应默认展开");
    await evaluate(`document.querySelector(".question-reply summary").click()`);
    await evaluate(`document.querySelector('.question-reply a[href$="#passage-20-shanmu-t2"]').click()`);
    await waitFor(`location.hash === "#passage-20-shanmu-t2"
      && document.querySelector("[data-current-passage]")?.id === location.hash.slice(1)
      && [...(CSS.highlights.get("source-match") ?? [])].join("").includes("周将处夫材与不材之间")`, "全本第 2 段命中庄子答语");

    step("短屏对读：精读第一节末句在视口内");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 320, height: 568, deviceScaleFactor: 1, mobile: true });
    await evaluate(`document.querySelector("#passage-20-shanmu-t2 .folio-number").click()`);
    await waitFor(`document.querySelector("#passage-20-shanmu-t2 .text-parallels")?.clientHeight > 0`, "对读入口可见");
    await evaluate(`document.querySelector('#passage-20-shanmu-t2 a[href$="#passage-20-shanmu-1"]').click()`);
    await waitFor(`(() => {
      const ranges = [...(CSS.highlights.get("source-match") ?? [])];
      return document.querySelector("[data-current-passage]")?.id === "passage-20-shanmu-1"
        && ranges.join("") === "先生将何处"
        && ranges.every(r => r.getBoundingClientRect().top >= document.querySelector(".reader-nav").getBoundingClientRect().bottom
          && r.getBoundingClientRect().bottom <= innerHeight);
    })()`, "引句完整显示在阅读栏下方");

    step("句读：目录进第四段，查词、繁体拼音与译读不挪用精读节号");
    await goto("/chapters/", "句读");
    await hydrated();
    await evaluate(`document.querySelector('[data-chapter-progress="03-yangsheng-zhu"] .catalog-question').click()`);
    const fourth = `document.getElementById("passage-03-yangsheng-zhu-t4")`;
    await waitFor(`document.querySelectorAll(".passage-study").length === 7 &&
      ${fourth}.querySelector(".translation-text").textContent.includes("手也为此慢下来") &&
      [...(CSS.highlights.get("source-match") ?? [])].join("") === "每至于族"`, "查阅落到全本第四段");
    await evaluate(`${fourth}.querySelector(".folio-number").click()`);
    const phonetic = `${fourth}.querySelector('.folio-actions button:nth-child(3)')`;
    await waitFor(`!!${phonetic}`, "段落拼音工具");
    await evaluate(`${phonetic}.click()`);
    await waitFor(`!!${fourth}.querySelector(".pinyin-original ruby")`, "显示拼音");
    await evaluate(`document.querySelector('[aria-label="切换到繁体字形"]').click()`);
    await waitFor(`(() => {
      const ranges = [...(CSS.highlights.get("source-match") ?? [])];
      const p = ${fourth};
      return ranges.join("") === "每至於族" && ranges.every(r =>
        r.startContainer.parentElement.closest("ruby") && r.getBoundingClientRect().width > 0)
        && p.querySelector(".text-parallels").getBoundingClientRect().top >=
           p.querySelector(".pinyin-original").getBoundingClientRect().bottom;
    })()`, "高亮落在可见的注音原字上，对读入口仍在段末");
    const knot = `${fourth}.querySelector('.pinyin-original [aria-label="族"]')`;
    await evaluate(`${knot}.click()`);
    await waitFor(`document.querySelector(".word-slip[open] aside")?.innerText.includes("族庖月更刀") &&
      document.querySelector(".word-slip").innerText.includes("筋骨交錯盤結")`, "不离开第四段就可对读第三段的「族庖」");
    await evaluate(`document.querySelector(".word-slip button").click()`);
    await waitFor(`document.activeElement === ${knot}`, "收笺把焦点还给原字");
    await evaluate(`${phonetic}.click()`);
    await waitFor(`${phonetic}.textContent === "顯示拼音" &&
      !${fourth}.querySelector("ruby") && [...CSS.highlights.get("source-match")].every(r => r.getBoundingClientRect().width > 0)`,
    "收起拼音时按钮与查阅标记同时复原");

    step("精研：图录双入口，三处心斋各有所指，师生两句问话互相回指");
    await goto("/chapters/?view=gallery", "内篇图录");
    await hydrated();
    await waitFor(`document.querySelector(".catalog-view [value=gallery]").checked &&
      ["02-qiwu-lun","06-dazong-shi"].every(id => {
        const pair = document.querySelectorAll('[data-chapter-progress="' + id + '"] .catalog-question');
        if (pair.length !== 2) return false;
        const [a, b] = [...pair].map(el => el.getBoundingClientRect());
        return a.width && b.width && (a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
      })`, "问读入口不会遮住句读");
    await evaluate(`window.__inner = true; document.querySelector('[data-chapter-progress="04-renjian-shi"] .catalog-reading').click()`);
    const heart = `Array.from(document.querySelectorAll("#passage-04-renjian-shi-t9 .original-text [data-slip]")).filter(el => el.textContent === "心斋")`;
    const found = `[...(CSS.highlights.get("source-match") ?? [])].join("")`;
    await waitFor(`window.__inner && ${heart}.length === 3 && ${found} === "敢问心斋"`, "目录定位第二处心斋");
    for (const i of [0, 2, 1]) {
      await evaluate(`${heart}[${i}].click()`);
      await waitFor(`document.querySelector(".word-slip[open] .slip-basis a")?.href.endsWith("5786.html#p${19 + i}")`,
        `第 ${i + 1} 处心斋核对应古注`);
      if (i !== 1) {
        await evaluate(`document.querySelector(".word-slip button").click()`);
        await waitFor(`!document.querySelector(".word-slip[open]")`, "收笺");
      }
    }
    await evaluate(`document.querySelector(".word-slip aside a").click()`);
    // pushState 不更新 :target，按阅读器实际所在的段落检查两个词位。
    const forgetting = `Array.from(document.querySelectorAll("#passage-06-dazong-shi-t29[data-current-passage] .original-text [data-slip]")).filter(el => el.textContent === "坐忘")`;
    await waitFor(`window.__inner && location.hash === "#passage-06-dazong-shi-t29" &&
      ${found} === "何谓坐忘" && ${forgetting}.length === 2`, "仲尼问坐忘");
    await evaluate(`${forgetting}[1].click()`);
    await waitFor(`document.querySelector(".word-slip[open] .slip-basis a")?.href.endsWith("5788.html#p57") &&
      document.querySelector(".word-slip aside a")?.hash === "#passage-02-qiwu-lun-t1"`, "颜回答「此谓坐忘」，对读「吾丧我」");
    await evaluate(`document.querySelector(".word-slip button").click()`);
    await waitFor(`!document.querySelector(".word-slip[open]")`, "收起答句");
    await evaluate(`${forgetting}[0].click()`);
    await waitFor(`document.querySelector(".word-slip[open] .slip-basis a")?.href.endsWith("5788.html#p56") &&
      document.querySelector(".word-slip aside a")?.hash === "#passage-04-renjian-shi-t9"`, "问句回指颜回问心斋");
    await evaluate(`history.back()`);
    await waitFor(`window.__inner && ${found} === "敢问心斋" && !document.querySelector(".word-slip[open]")`, "回到原问句");

    step("问读图录：核《天运》原字，后退保留答语、引文位置与草稿");
    await goto("/reading-routes/");
    await hydrated();
    await evaluate(`window.__inquiryVisit = true; document.querySelector('main a[href="/reading-routes/xiangwang/"]').click()`);
    await waitFor(`location.pathname === "/reading-routes/xiangwang/" && document.querySelector("#reply")?.open === false`, "相忘于江湖先问后答");
    await evaluate(`document.querySelector(".question-index a:last-child").click()`);
    await waitFor(`location.hash && !!document.querySelector(".question-scene:target")`, "跳到最后一幕");
    await evaluate(`document.querySelector(".inline-note textarea").focus()`);
    await cdp("Input.insertText", { text: "再读泉涸" });
    await evaluate(`document.querySelector("#reply summary").click()`);
    const source = `document.querySelector('#reply a[href$="#passage-14-tianyun-t19"]')`;
    await evaluate(`${source}.scrollIntoView({ behavior: "instant", block: "center" })`);
    await evaluate(`${source}.click()`);
    await waitFor(`location.hash === "#passage-14-tianyun-t19" &&
      [...(CSS.highlights.get("source-match") ?? [])].join("").includes("不若相忘于江湖")`, "《天运》作「不若」");
    await evaluate(`history.back()`);
    await waitFor(`document.querySelector("#reply")?.open && document.querySelector(".inline-note textarea")?.value === "再读泉涸"
      && document.activeElement === ${source} && ${source}.getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom
      && ${source}.getBoundingClientRect().bottom <= innerHeight`, "回到原引句，答语展开且未提交的文字仍在");
    if (!(await evaluate(`window.__inquiryVisit && !localStorage.getItem("zhuangzi-annotations")`))) {
      fail("问读发生了整页刷新或草稿被写入了正式批注");
    }

    step("私人手卷：从年鉴查原文，后退回到所选卷页、年份和旧稿");
    // 只在冒烟的临时浏览器中准备跨年手记，刻意让画页与查阅的篇目不同。
    await evaluate(`localStorage.setItem("zhuangzi-annotations", JSON.stringify({
      "02-qiwu-lun::02-qiwu-lun-t31": {
        chapterId: "02-qiwu-lun", passageId: "02-qiwu-lun-t31",
        text: "梦醒以后", createdAt: +new Date(2025, 0, 1, 1),
        previous: [{ text: "梦中不知是梦", createdAt: +new Date(2024, 11, 31, 23) }]
      }
    }))`);
    await goto("/report/");
    await waitFor(`document.querySelectorAll(".folio-picture").length === 33`, "手卷展开");
    await evaluate(`(() => {
      window.__journalVisit = true;
      const folio = document.querySelector(".folio-page");
      folio.value = "16";
      folio.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await waitFor(`document.querySelector('.folio-picture[aria-hidden="false"] h2')?.textContent === "秋水"`, "翻至秋水");
    await evaluate(`document.querySelector('.journal-heading a[href$="#almanac"]').click()`);
    await waitFor(`location.hash === "#almanac"`, "跳至年鉴");
    await evaluate(`(() => {
      const year = document.querySelector("#almanac select");
      year.value = "2024";
      year.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    const manuscript = `document.querySelector('.annual-writing header a[href$="#passage-02-qiwu-lun-t31"]')`;
    await waitFor(`document.querySelector(".annual-draft blockquote")?.textContent === "梦中不知是梦"`, "旧稿归入当年");
    await evaluate(`document.querySelector(".other-drafts summary").click()`);
    await evaluate(`${manuscript}.scrollIntoView({ behavior: "instant", block: "center" })`);
    await evaluate(`${manuscript}.click()`);
    await waitFor(`document.querySelector("[data-current-passage]")?.id === "passage-02-qiwu-lun-t31"`, "读《齐物论》梦蝶原段");
    await evaluate(`history.back()`);
    await waitFor(`window.__journalVisit && location.hash === "#almanac" &&
      document.querySelector("#almanac select")?.value === "2024" && document.querySelector(".folio-page")?.value === "16" &&
      document.querySelector(".other-drafts[open] blockquote")?.textContent === "梦醒以后" &&
      document.activeElement === ${manuscript} && ${manuscript}.getBoundingClientRect().bottom <= innerHeight &&
      ${manuscript}.getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom`,
    "回到年鉴原入口，其他年份的稿件仍展开");

    step("四时山水：固定秋景的夜读小屏只请求一张封面，展卷后才加载画心");
    await evaluate(`localStorage.setItem("siteTheme", "yedu"); localStorage.setItem("zhuangzi-landscape", "autumn")`);
    await goto("/");
    await hydrated();
    const artRequests = `performance.getEntriesByType("resource").map(e => new URL(e.name).pathname)
      .filter(path => /^\\/ink\\/(seasons\\/|river|moon|xishan)/.test(path))`;
    await waitFor(`${artRequests}.includes("/ink/seasons/autumn-night-small.avif")`, "固定秋景与夜读主题同时生效");
    if (await evaluate(`${artRequests}.length !== 1`)) fail("首页提前请求了其他山水或画心");
    await evaluate(`document.querySelector(".scroll-invitation").click()`);
    await waitFor(`document.querySelector("dialog[open] .scroll-frame img")?.naturalWidth === 2240 &&
      ${artRequests}.includes("/ink/seasons/autumn-scroll.avif")`, "秋景画心展开");
    await evaluate(`document.querySelector(".scroll-heading button").click()`);
    await cdp("Emulation.clearDeviceMetricsOverride");

    step("概念页");
    await goto(CONCEPT, "概念页");
    await expectH1(/^道/);
    await hydrated();

    step("概念选句并卷：查完原段，摘句、折页、草稿和焦点仍在");
    const compare = `document.querySelector('.concept-text a[href^="/desk/"]')`;
    const third = `document.querySelector(".desk-passage:last-child")`;
    const readSource = `${third}.querySelector("footer a")`;
    await evaluate(`window.__quotes = [...document.querySelectorAll(".concept-example mark")].map(m => m.textContent);
      document.querySelector(".concept-study").open = true;
      ${compare}.scrollIntoView({ block: "center", behavior: "instant" }); ${compare}.click()`);
    await waitFor(`window.__quotes?.length === 3 && [...document.querySelectorAll(".desk-passage mark")]
      .map(m => m.textContent).join("|") === window.__quotes.join("|") &&
      !!document.querySelector(".desk-note textarea:enabled")`, "三处对读引句与概念页相同");
    await evaluate(`document.querySelector(".desk-note textarea").focus()`);
    await cdp("Input.insertText", { text: "并卷未定稿" });
    await evaluate(`document.querySelector(".desk-rail button:last-child").click()`);
    await evaluate(`${third}.querySelector("details").open = true;
      ${third}.querySelector("details button:last-child").click()`);
    await waitFor(`${third}.querySelector("mark").textContent !== window.__quotes[2]`, "换了一句摘读");
    await evaluate(`window.__pin = ${third}.querySelector("mark").textContent;
      ${third}.querySelector("details").open = true;
      ${readSource}.scrollIntoView({ block: "center", behavior: "instant" }); ${readSource}.click()`);
    await waitFor(`!!document.querySelector(".reading-lookup") && new URL(location).searchParams.get("find") === window.__pin`,
      "回到所选摘句的出处");
    await evaluate("history.back()");
    await waitFor(`document.activeElement === ${readSource} && !!${third}.querySelector("details[open]") &&
      ${third}.querySelector("mark").textContent === window.__pin &&
      document.querySelector('.desk-rail button:last-child[aria-pressed=true]') &&
      document.querySelector(".desk-note textarea").value === "并卷未定稿" &&
      !JSON.stringify(history.state).includes("并卷未定稿") && !Object.keys(localStorage).some(k => k.startsWith("zhuangzi-desk-notes"))`,
    "摘句与折页复原，草稿不入书斋或历史项");
    await evaluate("history.back()");
    await waitFor(`document.activeElement === ${compare} && document.querySelector(".concept-study")?.open`,
      "回到概念页，精读关联仍展开");

    // 5. 搜索：带查询参数打开，应出现指向篇章的结果链接
    step("搜索");
    await goto("/search/?q=" + encodeURIComponent("逍遥"), "搜索");
    await hydrated();
    await waitFor(`document.querySelectorAll("main a[href^='/chapters/']").length > 0`, "搜索「逍遥」出现结果");

    step("搜索深翻后返回原条目");
    await goto("/search/?q=" + encodeURIComponent("道"));
    const hit = `document.querySelectorAll("main a[id^=hit-]")[35]`;
    await waitFor(`document.querySelectorAll("main a[id^=hit-]").length === 20`, "首批 20 条搜索结果就位");
    await evaluate(`[...document.querySelectorAll("main button")].find(b => b.textContent.includes("继续看其余")).click()`);
    await waitFor(`!!${hit}`, "第二批结果已展开");
    await evaluate(`${hit}.scrollIntoView({ behavior: "instant", block: "center" }); ${hit}.click()`);
    await waitFor(`!!document.querySelector(".reading-lookup")`, "进入第 36 条原文");
    await evaluate(`history.back()`);
    await waitFor(`document.activeElement === ${hit} && ${hit}.getBoundingClientRect().top > 0 &&
      ${hit}.getBoundingClientRect().bottom <= innerHeight`, "焦点和视口回到第 36 条");

    step("从检索并卷：按原文字位带入命中，返回仍在第二批结果");
    const tray = `document.querySelector(".desk-tray a")`;
    for (const i of [33, 35]) {
      await evaluate(`document.querySelectorAll(".source-hit .desk-pick")[${i}].click()`);
    }
    await waitFor(`document.querySelectorAll(".source-hit [aria-pressed=true]").length === 2`, "案上两段");
    await evaluate(`window.__picks = [33, 35].map(i => document.querySelectorAll(".source-hit mark")[i].textContent);
      ${hit}.scrollIntoView({ behavior: "instant", block: "center" });
      window.__beforeDesk = ${hit}.getBoundingClientRect().top; ${tray}.click()`);
    await waitFor(`location.pathname === "/desk/" && !location.search && [...document.querySelectorAll(".desk-passage mark")]
      .map(m => m.textContent).join("|") === window.__picks.join("|")`, "原文标记与检索相同，不把查询带入地址");
    await evaluate("history.back()");
    await waitFor(`document.activeElement === ${tray} && document.querySelectorAll(".source-hit").length === 40 &&
      Math.abs(${hit}.getBoundingClientRect().top - window.__beforeDesk) <= 1`, "吸顶入口接回焦点，列表不跳动");

    step("精读热图：从第 35 个词目返回，保留统计口径与卷内位置");
    await goto("/heatmap/");
    await hydrated();
    await evaluate(`document.querySelector('[aria-label="热图读本"] button:last-child').click()`);
    await evaluate(`document.querySelector('[aria-label="统计口径"] button:last-child').click()`);
    await evaluate(`document.querySelector('[aria-label="显示高频词数量"] button:last-of-type').click()`);
    const term = `document.querySelectorAll(".heat-scroll a")[34]`;
    await waitFor(`!!${term} && document.querySelector(".heat-key").textContent.includes("精读按节数")`, "前 50 项精读节数");
    await evaluate(`${term}.scrollIntoView({ block: "center", behavior: "instant" });
      window.__heatY = document.querySelector(".heat-scroll").scrollTop; ${term}.click()`);
    await waitFor(`!!document.querySelector(".word-detail") && new URL(location).searchParams.get("scope") === "study"`, "按精读查词");
    await evaluate("history.back()");
    await waitFor(`document.activeElement === ${term} && document.querySelector(".heat-key").textContent.includes("精读按节数") &&
      Math.abs(document.querySelector(".heat-scroll").scrollTop - window.__heatY) <= 1`, "回到第 35 项");

    step("对读札记：两个标签页同刻保存六轮，不丢稿、不重稿");
    await concurrentNotes(chrome, base, primary);

    // 6. 404
    step("404 页");
    {
      current = "404 页";
      const before404 = problems.length;
      await cdp("Page.navigate", { url: base + "/no-such-page/" });
      await waitFor(`document.readyState === "complete" && /此页无何有/.test(document.querySelector("h1")?.textContent ?? "")`, "404 页渲染");
      await sleep(300);
      // 文档本身的 404 状态码会被 Chrome 记成一条 network 错误，属预期
      for (let i = problems.length - 1; i >= before404; i--) {
        if (/浏览器报错\(network\).*404.*no-such-page/.test(problems[i])) problems.splice(i, 1);
      }
    }

    // 7. 离线页（直接打开）
    step("离线页");
    await goto("/offline/", "离线页");
    if (!(await evaluate(`document.body.innerText.trim().length > 0`))) fail("离线页是空的");

    // 8. Service Worker：注册 → 缓存概念页与手卷 → 断网回放
    step("Service Worker 注册与离线回放");
    await goto("/", "Service Worker");
    await evaluate(`navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(() => true)`);
    await waitFor(`navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready.then((r) => r.active?.state === "activated")`, "SW 激活");
    await goto(CONCEPT, "Service Worker"); // 这次导航经过 SW，写入页面缓存
    await waitFor(`navigator.serviceWorker.controller !== null`, "页面受 SW 控制");
    await waitFor(`caches.keys().then(async (ks) => { for (const k of ks) if (await (await caches.open(k)).match("${CONCEPT}")) return true; return false; })`, "概念页进入缓存");
    await goto("/report/", "手卷离线准备");
    await waitFor(`(async () => {
      const images = new Set([...document.querySelectorAll(".seal-volume img")].map(i => i.src));
      if (images.size !== 33) return false;
      return (await Promise.all(["/report/", ...images].map(url => caches.match(url)))).every(Boolean);
    })()`, "手卷与屏幕外的三十三幅小景进入缓存");

    step("独立访客只打开《人间世》全本，未查词、未圈点、未切字形");
    const { browserContextId: readerId } = await chrome.send("Target.createBrowserContext");
    const reader = await openTab(chrome, base, readerId);
    await reader.goto(`${RENJIAN}text/`, current);
    await reader.waitFor(`(async () => {
      if (!navigator.serviceWorker.controller || !await caches.match(location.pathname + "slips.json")) return false;
      const files = [location.pathname, ...performance.getEntriesByType("resource").map(r => r.name)
        .filter(src => src.startsWith(location.origin + "/_next/static/"))];
      return (await Promise.all(files.map(src => caches.match(src)))).every(Boolean);
    })()`, "只读正文也已缓存本篇及按需脚本");

    step("独立访客只打开空白检索页，等待首次安装与空闲缓存");
    const { browserContextId } = await chrome.send("Target.createBrowserContext");
    const blank = await openTab(chrome, base, browserContextId);
    await blank.goto("/search/", current);
    await blank.waitFor(`(async () => {
      if (!navigator.serviceWorker.controller || !document.querySelector(".search-starters")) return false;
      const files = ["/search/", "/search/index.txt", "/data/search-index.json",
        ...[...document.querySelectorAll(".search-starters img")].map(img => img.src),
        ...performance.getEntriesByType("resource").map(r => r.name).filter(src => src.startsWith(location.origin + "/_next/static/"))];
      return (await Promise.all(files.map(src => caches.match(src)))).every(Boolean);
    })()`, "未输入关键词，检索页、路由载荷、脚本和索引已缓存");

    offline = true;
    await new Promise((resolve) => {
      server.closeAllConnections();
      server.close(resolve);
    });
    step("停服后新标签页首次查「道」，切换精读与全本");
    const fresh = await openTab(chrome, base, browserContextId);
    await blank.close();
    await offlineFirstSearch(fresh);
    await fresh.close();
    await chrome.send("Target.disposeBrowserContext", { browserContextId });
    step("停服后新标签页从本篇版本说明查引句，首次圈点、刷新和切换繁简");
    const offlineReader = await openTab(chrome, base, readerId);
    await reader.close();
    await offlineReader.cdp("Network.enable");
    await offlineReader.cdp("Network.setCacheDisabled", { cacheDisabled: true });
    await editionLookup(offlineReader, true);
    await offlineFirstInk(offlineReader);
    await offlineReader.close();
    await chrome.send("Target.disposeBrowserContext", { browserContextId: readerId });
    await cdp("Page.bringToFront");
    await goto(firstBook, "客户端进入的全本，断网重开");
    await expectH1(/逍遥游/);
    await hydrated();
    await waitFor(`document.querySelectorAll(".text-section").length === 16 &&
      document.querySelector(".original-text")?.textContent.includes("北冥有鱼")`, "从未在线直达也能读满 16 段");
    await evaluate(`document.querySelector(".folio-number").click()`);
    await waitFor(`!!document.querySelector('.folio-actions:not([hidden]) button:nth-child(2)')`, "离线段落工具");
    await evaluate(`document.querySelector('.folio-actions:not([hidden]) button:nth-child(2)').click()`);
    await waitFor(`!!document.querySelector(".annotation-on textarea")`, "离线首次展开批注");
    const remedy = `document.getElementById("passage-01-xiaoyao-you-t13")`;
    await evaluate(`${remedy}.querySelector(".folio-number").click()`);
    await waitFor(`!!${remedy}.querySelector(".folio-actions button:nth-child(3)")`, "离线展开拼音工具");
    await evaluate(`${remedy}.querySelector(".folio-actions button:nth-child(3)").click()`);
    await waitFor(`!!${remedy}.querySelector('.pinyin-original [aria-label="不龟手"] ruby')`, "断网首次打开拼音");
    await evaluate(`${remedy}.querySelector('.pinyin-original [aria-label="不龟手"]').click()`);
    await waitFor(`document.querySelector(".word-slip[open] h2 small")?.textContent === "bù jūn shǒu" &&
      document.querySelector(".word-slip aside")?.textContent.includes("能不龟手")`, "从拼音原位查读第十四段的药方");
    await goto(CONCEPT, "离线回放");
    await expectH1(/^道/);
    await hydrated();
    await goto("/search/?q=" + encodeURIComponent("道"), "双读本离线检索");
    await waitFor(`document.querySelectorAll(".term-count").length === 2 &&
      document.querySelector(".tally-band").textContent.includes("359 次") &&
      document.querySelector(".tally-band").textContent.includes("62 次") &&
      !!document.querySelector('.shelf-ref[href="/concepts/dao/"]')`, "离线可读字面统计与题名关联");
    await goto("/report/", "离线翻卷");
    await waitFor(`!!document.querySelector(".folio-strip")`, "离线重开手卷");
    await evaluate(`document.querySelector(".folio-strip").dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }))`);
    await waitFor(`document.querySelector(".folio-page")?.value === "32" &&
      document.querySelector('.folio-picture:last-child[aria-hidden="false"] img')?.naturalWidth === 720`,
    "断网翻至末篇《天下》仍能看画");
    current = "离线未缓存页";
    await cdp("Page.navigate", { url: base + "/quotes/" });
    await waitFor(`document.readyState === "complete" && /离线|网络/.test(document.body?.innerText ?? "") && !document.querySelector("nav a[href='/chapters/']")`, "未缓存页面落到离线页");
    await sleep(300);
  } catch (err) {
    fail(`脚本异常: ${err.stack ?? err}`);
  } finally {
    chrome.close();
    if (server.listening) server.close();
  }

  if (problems.length) {
    console.error(`\n❌ 冒烟失败（${problems.length} 项）`);
    for (const p of problems) console.error("  - " + p);
    process.exit(1);
  }
  console.log("\n✅ 浏览器冒烟全部通过");
  process.exit(0);
}

main();
