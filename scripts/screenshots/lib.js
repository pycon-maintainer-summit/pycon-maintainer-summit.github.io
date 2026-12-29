// Shared by the scripts in this folder: where the instance is, cropping a
// screenshot to part of a page, reading an email, and, for the video, a
// drawn cursor, captions and a timeline. The video half is adapted from the
// screencasts kit in the summit's Flashlights repository.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const BASE = process.env.BASE_URL || "http://127.0.0.1:8017";
const MAILDEV = process.env.MAILDEV_URL || "http://127.0.0.1:9017";
const OUT = process.env.SHOTS || path.resolve(__dirname, "../../public/images/docs");
const PASSWORD = "password123";
const WIDTH = 1040;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openForShots() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: 900 },
    deviceScaleFactor: 2,
    locale: "en-US",
  });
  return { browser, context, page: await context.newPage() };
}

// A vertical band of the page: from the top of `from` to the bottom of `to`.
// Its margins are equal, unless the page has a side menu: then `across` is
// something as wide as the content.
async function band(page, from, to, file, { pad = 16, padBottom = 24, across } = {}) {
  // No focus ring on the last field filled in, and no hover highlight
  // wherever the last click left the mouse.
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.mouse.move(0, 0);
  // The app's own notices slide over the content.
  await page.addStyleTag({ content: ".toast { display: none !important }" });
  // Let the focus ring's fade-out transition finish.
  await page.waitForTimeout(600);
  const scrollY = await page.evaluate(() => window.scrollY);
  const a = await from.first().boundingBox();
  const b = await to.first().boundingBox();
  const left = Math.max(0, a.x - 24);
  const top = Math.max(0, a.y + scrollY - pad);
  const bottom = b.y + b.height + scrollY + padBottom;
  fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  const wide = across && (await across.first().boundingBox());
  const right = wide ? Math.min(WIDTH, wide.x + wide.width + 24) : WIDTH - left;
  await page.screenshot({
    path: path.join(OUT, file),
    fullPage: true,
    clip: { x: left, y: top, width: right - left, height: bottom - top },
  });
  console.log("wrote", path.join(OUT, file));
}

async function signIn(page, username) {
  await page.goto(BASE + "/accounts/login/");
  await page.fill('input[name="login"]', username);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.startsWith("/accounts/login"));
}

// The newest email to an address with a matching subject. The worker sends
// it, so it can take a few seconds to arrive.
async function mail(to, subject) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const mails = await (await fetch(MAILDEV + "/email")).json();
    const found = mails.filter((m) => m.to[0].address === to && subject.test(m.subject)).pop();
    if (found) return found;
    await sleep(500);
  }
  throw new Error(`no email to ${to} matching ${subject} in maildev after 30 seconds`);
}

const clearMail = () => fetch(MAILDEV + "/email/all", { method: "DELETE" });

const invitationLink = (email) =>
  /https?:\/\/[^\s"<>)]+\/speakers\/invitations\/[^\s"<>)]+/.exec(email.html)[0];

// --- The video -----------------------------------------------------------

// The video is the size of the viewport. Below 992 wide the app switches to
// its mobile layout.
const VIDEO = { width: 1024, height: 640 };

const OVERLAY = `
(() => {
  const boot = () => {
    if (document.getElementById('__cur')) return;
    const st = document.createElement('style');
    st.textContent = \`
      #__cur{position:fixed;z-index:2147483647;width:22px;height:22px;pointer-events:none;left:0;top:0;
        transform:translate(-4px,-2px)}
      #__cur svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
      .__rip{position:fixed;z-index:2147483646;width:14px;height:14px;border-radius:50%;
        border:3px solid #e0344f;pointer-events:none;transform:translate(-50%,-50%);
        animation:__rip .6s ease-out forwards}
      @keyframes __rip{to{width:56px;height:56px;opacity:0}}
      #__cap{position:fixed;z-index:2147483645;left:0;right:0;bottom:0;padding:12px 24px;pointer-events:none;
        background:rgba(24,30,50,.92);color:#fff;font:600 22px/1.3 system-ui,sans-serif;text-align:center}
      body{padding-bottom:90px !important}
    \`;
    document.head.appendChild(st);
    const c = document.createElement('div'); c.id = '__cur';
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2l14 8-6 2 3 7-3 1-3-7-5 4z" fill="#fff" stroke="#111" stroke-width="1.4"/></svg>';
    document.body.appendChild(c);
    c.style.left = (+sessionStorage.getItem('__x') || 40) + 'px';
    c.style.top = (+sessionStorage.getItem('__y') || 40) + 'px';
    window.__moveCursor = (x, y) => { c.style.left = x + 'px'; c.style.top = y + 'px';
      sessionStorage.setItem('__x', x); sessionStorage.setItem('__y', y); };
    window.__ripple = (x, y) => { const r = document.createElement('div'); r.className = '__rip';
      r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r);
      setTimeout(() => r.remove(), 700); };
    window.__caption = (text) => { let e = document.getElementById('__cap');
      if (!e) { e = document.createElement('div'); e.id = '__cap'; document.body.appendChild(e); }
      e.textContent = text; e.hidden = !text; sessionStorage.setItem('__capt', text); };
    const saved = sessionStorage.getItem('__capt'); if (saved) window.__caption(saved);
  };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
`;

async function openForVideo(dir) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: VIDEO,
    locale: "en-US",
    recordVideo: { dir, size: VIDEO },
  });
  await context.addInitScript(OVERLAY);
  return { browser, context, page: await context.newPage() };
}

const caption = (page, text) => page.evaluate((t) => window.__caption(t), text);

// The email itself, as the person who got it reads it.
async function showEmail(page, email) {
  // Each site keeps its own caption, so clear this one before leaving it.
  await caption(page, "");
  await page.goto(`${MAILDEV}/email/${email.id}/html`);
  await page.addStyleTag({ content: "a { overflow-wrap: anywhere } body { padding: 24px 80px !important }" });
}

async function pointAt(page, target) {
  await target.scrollIntoViewIfNeeded();
  let box = await target.boundingBox();
  // Not under the caption.
  if (box.y + box.height > VIDEO.height - 80) {
    await page.evaluate((by) => window.scrollBy({ top: by, behavior: "smooth" }), box.y - VIDEO.height / 2);
    await sleep(600);
    box = await target.boundingBox();
  }
  const x = box.x + Math.min(box.width / 2, 120);
  const y = box.y + box.height / 2;
  const from = await page.evaluate(() => [
    +sessionStorage.getItem("__x") || 40,
    +sessionStorage.getItem("__y") || 40,
  ]);
  for (let i = 1; i <= 14; i++) {
    const step = [from[0] + ((x - from[0]) * i) / 14, from[1] + ((y - from[1]) * i) / 14];
    await page.evaluate(([a, b]) => window.__moveCursor(a, b), step);
    await sleep(22);
  }
  return [x, y];
}

async function click(page, target, { pause = 700 } = {}) {
  const at = await pointAt(page, target);
  await page.evaluate(([a, b]) => window.__ripple(a, b), at);
  await sleep(150);
  await target.click();
  await sleep(pause);
}

async function type(page, target, text, { delay = 45 } = {}) {
  await click(page, target, { pause: 150 });
  await target.pressSequentially(text, { delay });
  await sleep(250);
}

// `at(t)` waits until t seconds into the video. A step that runs late is
// logged, so the times in a script can be tuned to a narration.
function startClock() {
  const start = Date.now();
  const now = () => (Date.now() - start) / 1000;
  return {
    now,
    async at(t) {
      const wait = t - now();
      if (wait > 0) await sleep(wait * 1000);
      else if (wait < -0.7) console.log(`late by ${(-wait).toFixed(1)}s at ${t}s`);
    },
  };
}

module.exports = {
  BASE, MAILDEV, OUT, PASSWORD, sleep, openForShots, band, signIn, mail, clearMail,
  invitationLink, openForVideo, caption, showEmail, pointAt, click, type, startClock,
};
