#!/usr/bin/env tsx
// Browser-automation X video workflows — NO X API keys.
//
// Drives your own logged-in X account in a real (headed) Chrome/Edge window
// via Playwright:
//   login   Open the browser once and log in manually. The session persists
//           in data/browser-profile (your cookies never leave this machine).
//   scrape  Visit account /media pages, collect video-post URLs, then run
//           the normal yt-dlp/API scrape pipeline on them.
//   post    Publish unposted downloads through the web composer (attach file
//           -> caption -> Post), capture the new post ID, record state, and
//           mirror to teklrn.com/social.
//   delete  Delete posts via the web UI ("..." -> Delete), then clean up
//           state, the mirrored /social post, and the local file.
//
// WARNINGS: X's automation rules prohibit automating the web client; X may
// flag/limit accounts that post through automation, and UI changes break
// selectors. Use your own account, small volumes, human-scale delays (built
// in). Posting via the official API (scripts/x-video.ts) remains the
// supported path; this is the key-free fallback you asked for.

import { existsSync, mkdirSync, readFileSync } from "fs";
import type { Page } from "playwright-core";
import { resolve } from "path";

// Load .env.local then .env BEFORE importing app modules (supabase.ts reads
// env at module init). Existing shell env wins.
function loadEnvFile(file: string): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?\s*$/);
    if (!m) continue;
    const key = m[1]!;
    let value = (m[2] ?? "").trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnvFile(resolve(process.cwd(), ".env.local"));
loadEnvFile(resolve(process.cwd(), ".env"));

const HELP = `Usage: npm run x-video-browser -- <login|scrape|post|delete> [options]

 login    Open headed Chrome; log in to X manually (once — session persists
          in data/browser-profile).  npm run x-video-browser -- login
 scrape   Collect video posts from account /media pages, download via yt-dlp.
          npm run x-video-browser -- scrape --url https://x.com/NASA --max-results 2
          npm run x-video-browser -- scrape --interests --max-results 2
 post     Publish unposted downloads via the web composer.
          npm run x-video-browser -- post [--limit 3] [--dry-run]
 delete   Delete posts via the web UI (needs --confirm-delete).
          npm run x-video-browser -- delete --dry-run --id <x-post-id>
          npm run x-video-browser -- delete --confirm-delete --id <x-post-id>

Flags: --dry-run  --confirm-delete  --headless  --url <v> (repeatable)
       --interests  --max-results <n>  --limit <n>  --id <v> (repeatable)
       --ids <csv>  --download-dir <path>  --login-timeout <seconds>`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = () => sleep(900 + Math.random() * 1400);

type Flags = {
  dryRun: boolean;
  confirmDelete: boolean;
  headless: boolean;
  interests: boolean;
  urls: string[];
  ids: string[];
  downloadDir: string;
  limit?: number;
  maxResults?: number;
  loginTimeoutSec: number;
};

function parseArgs(argv: string[]): Flags {
  const flags: Flags = {
    dryRun: false, confirmDelete: false, headless: false, interests: false,
    urls: [], ids: [],
    downloadDir: resolve(process.env.X_VIDEO_DOWNLOAD_DIR || "data/x-videos"),
    loginTimeoutSec: 180,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const takeValue = () => {
      const inline = arg.match(/^--[^=]+=(.+)$/)?.[1];
      if (inline !== undefined) return inline;
      const next = argv[++i];
      if (next === undefined) throw new Error(`Missing value for ${arg}`);
      return next;
    };
    if (arg === "--dry-run") flags.dryRun = true;
    else if (arg === "--confirm-delete") flags.confirmDelete = true;
    else if (arg === "--headless") flags.headless = true;
    else if (arg === "--interests") flags.interests = true;
    else if (arg === "--url") flags.urls.push(takeValue());
    else if (arg === "--id") flags.ids.push(takeValue());
    else if (arg === "--ids") flags.ids.push(...takeValue().split(",").map((s) => s.trim()).filter(Boolean));
    else if (arg === "--download-dir") flags.downloadDir = resolve(takeValue());
    else if (arg === "--limit") flags.limit = Number.parseInt(takeValue(), 10);
    else if (arg === "--max-results") flags.maxResults = Number.parseInt(takeValue(), 10);
    else if (arg === "--login-timeout") flags.loginTimeoutSec = Number.parseInt(takeValue(), 10);
    else if (arg.startsWith("--")) throw new Error(`Unknown flag: ${arg}\n\n${HELP}`);
    else flags.urls.push(arg); // positional URL/id tolerance
  }
  return flags;
}

const PROFILE_DIR = resolve(process.env.X_BROWSER_PROFILE_DIR || "data/browser-profile");

async function launchBrowser(headless: boolean) {
  const { chromium } = await import("playwright-core");
  mkdirSync(PROFILE_DIR, { recursive: true });
  const opts = {
    headless,
    viewport: { width: 1280, height: 900 },
    args: ["--disable-blink-features=AutomationControlled"],
  };
  const errors: string[] = [];
  for (const channel of ["chrome", "msedge"] as const) {
    try {
      return await chromium.launchPersistentContext(PROFILE_DIR, { ...opts, channel });
    } catch (err) {
      errors.push(`${channel}: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}`);
    }
  }
  try {
    return await chromium.launchPersistentContext(PROFILE_DIR, opts);
  } catch (err) {
    throw new Error(
      `Could not launch a browser (${errors.join("; ")}). Install Google Chrome/Edge, ` +
        `or run: npx playwright install chromium (${err instanceof Error ? err.message.split("\n")[0] : String(err)})`,
    );
  }
}

async function loggedInHandle(page: Page): Promise<string | null> {
  const href = await page.locator('a[data-testid="AppTabBar_Profile_Link"]').first().getAttribute("href").catch(() => null);
  const m = href?.match(/^\/([A-Za-z0-9_]{1,15})$/);
  return m ? m[1]! : null;
}

/** Go home; if not logged in, wait for the user to log in in the headed window. */
async function ensureLoggedIn(page: Page, timeoutSec: number, headless: boolean): Promise<string | null> {
  await page.goto("https://x.com/home", { waitUntil: "domcontentloaded" }).catch(() => {});
  let handle = await loggedInHandle(page);
  if (handle) return handle;
  if (headless) return null;
  console.log("Not logged in yet — log in to X in the opened browser window…");
  const deadline = Date.now() + timeoutSec * 1000;
  while (Date.now() < deadline) {
    await sleep(3000);
    handle = await loggedInHandle(page);
    if (handle) return handle;
    // In case login redirected away from /home, navigate back once.
    if (!page.url().includes("x.com/home")) {
      await page.goto("https://x.com/home", { waitUntil: "domcontentloaded" }).catch(() => {});
    }
  }
  return null;
}

/** Collect status URLs from an account's /media tab (newest first). */
async function collectMediaPostUrls(page: Page, username: string, limit: number): Promise<string[]> {
  await page.goto(`https://x.com/${encodeURIComponent(username)}/media`, { waitUntil: "domcontentloaded" });
  await page.locator('a[href*="/status/"]').first().waitFor({ state: "visible", timeout: 20_000 }).catch(() => {});
  const seen: string[] = [];
  for (let round = 0; round < 8 && seen.length < limit; round++) {
    const hrefs = await page.evaluate((handle: string) => {
      const out: string[] = [];
      const re = new RegExp("^/" + handle + "/status/\\d+$");
      document.querySelectorAll('a[href*="/status/"]').forEach((a) => {
        const href = a.getAttribute("href");
        if (href && re.test(href) && !out.includes(href)) out.push(href);
      });
      return out;
    }, username);
    for (const href of hrefs) {
      const url = `https://x.com${href}`;
      if (!seen.includes(url)) seen.push(url);
      if (seen.length >= limit) break;
    }
    if (seen.length >= limit) break;
    await page.evaluate(() => window.scrollBy(0, document.body.scrollHeight));
    await sleep(1500);
  }
  return seen.slice(0, limit);
}

async function postOne(page: Page, caption: string, filePath: string): Promise<string | null> {
  await page.goto("https://x.com/compose/post", { waitUntil: "domcontentloaded" });
  const box = page.locator('[data-testid="tweetTextarea_1"], [data-testid="tweetTextarea_0"]').first();
  await box.waitFor({ state: "visible", timeout: 30_000 });
  await box.click();
  await page.keyboard.type(caption);
  await jitter();
  const fileInput = page.locator('input[type="file"]').first();
  await fileInput.setInputFiles(filePath);
  // Wait until X enables the Post button (media uploaded + text present).
  await page.waitForFunction(
    () => {
      const b = document.querySelector('[data-testid="tweetButton"]') as HTMLButtonElement | null;
      return Boolean(b && !b.disabled);
    },
    undefined,
    { timeout: 180_000, polling: 1000 },
  );
  await jitter();
  await page.locator('[data-testid="tweetButton"]').first().click();
  await page.getByText(/Your post was sent|Your post has been sent/i).first()
    .waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
  await jitter();
  // Capture the new post id from the author's profile (newest first).
  const handle = await loggedInHandle(page);
  if (!handle) return null;
  await page.goto(`https://x.com/${handle}`, { waitUntil: "domcontentloaded" });
  const href = await page.locator('article a[href*="/status/"]').first().getAttribute("href").catch(() => null);
  return href?.match(/\/status\/(\d+)/)?.[1] ?? null;
}

async function deleteOne(page: Page, xPostId: string): Promise<boolean> {
  await page.goto(`https://x.com/i/status/${xPostId}`, { waitUntil: "domcontentloaded" });
  const caret = page.locator('article [data-testid="caret"]').first();
  await caret.waitFor({ state: "visible", timeout: 20_000 });
  await caret.click();
  await page.getByRole("menuitem", { name: /^delete$/i }).first().click();
  await page.locator('[data-testid="confirmationSheetConfirm"]').click();
  await page.getByText(/Your post was deleted|post deleted/i).first()
    .waitFor({ state: "visible", timeout: 15_000 }).catch(() => {});
  return true;
}

async function main(): Promise<number> {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || ["--help", "-h", "help"].includes(command)) {
    console.log(HELP);
    return command ? 0 : 2;
  }
  const flags = parseArgs(rest);
  const state = await import("../src/lib/x-video-state");
  const { truncateCaption } = await import("../src/lib/x-video-client");

  // ---------- post (dry-run needs no browser) ----------
  if (command === "post") {
    if (!state.stateConfigured()) { console.error("Supabase not configured — cannot list unposted downloads."); return 2; }
    const unposted = (await state.listUnpostedDownloads()).slice(0, flags.limit ?? 3);
    if (flags.dryRun) {
      for (const d of unposted) console.log(`[planned] download=${d.id} sourcePost=${d.source_post_id} author=@${d.author ?? "-"} file=${d.file_path ?? d.video_url ?? "-"}`);
      console.log(JSON.stringify({ command, mode: "DRY-RUN", total: unposted.length }, null, 2));
      return 0;
    }
    if (!unposted.length) { console.log("No unposted downloads."); return 0; }
    const { createSocialMirror } = await import("../src/lib/x-video-workflows");
    const ctx = await launchBrowser(flags.headless);
    const page = await ctx.newPage();
    let posted = 0;
    try {
      const handle = await ensureLoggedIn(page, flags.loginTimeoutSec, flags.headless);
      if (!handle) { console.error("Not logged in to X. Run `npm run x-video-browser -- login` first (headed), then retry."); return 2; }
      console.log(`Logged in as @${handle}. Publishing ${unposted.length} post(s) via web composer…`);
      for (const download of unposted) {
        const caption = truncateCaption(download.caption?.trim() || `Shared video${download.author ? ` from @${download.author}` : ""}`);
        try {
          if (!download.file_path || !existsSync(download.file_path)) {
            throw new Error("No local file to attach (scrape with yt-dlp first so file_path exists)");
          }
          const xPostId = await postOne(page, caption, download.file_path);
          const statePostId = crypto.randomUUID();
          await state.createPost({ id: statePostId, xPostId: xPostId ?? undefined, downloadId: download.id, caption, status: "completed" });
          await state.updateDownload(download.id, { status: "posted" });
          let socialPostId: string | undefined;
          let warning: string | undefined;
          if (download.video_url) {
            try {
              socialPostId = await createSocialMirror(download, caption);
              await state.updatePost(statePostId, { socialPostId }).catch(() => {});
            } catch (err) {
              warning = `Posted to X but not mirrored to /social: ${err instanceof Error ? (err as Error).message : String((err as { message?: string })?.message ?? err)}`;
            }
          }
          posted++;
          console.log(`[posted] download=${download.id} xPost=${xPostId ?? "(id not captured)"} socialPost=${socialPostId ?? "-"}${warning ? ` warning=${warning}` : ""}`);
        } catch (err) {
          const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
          console.log(`[failed] download=${download.id} error=${message}`);
          await state.createPost({ id: crypto.randomUUID(), downloadId: download.id, caption, status: "failed", error: message }).catch(() => {});
        }
        await jitter();
      }
    } finally {
      await ctx.close().catch(() => {});
    }
    console.log(JSON.stringify({ command, posted, total: unposted.length }, null, 2));
    return posted === unposted.length ? 0 : 1;
  }

  // ---------- delete ----------
  if (command === "delete") {
    const ids = [...flags.ids, ...flags.urls.filter((u) => /^\d+$/.test(u))];
    if (!ids.length) { console.error(`delete needs --id <x-post-id|state-id>.\n\n${HELP}`); return 2; }
    if (!flags.dryRun && !flags.confirmDelete) {
      console.error("Refusing to delete live X posts without --confirm-delete. Preview with --dry-run first.");
      return 2;
    }
    type Plan = { inputId: string; xPostId: string; trackedId?: string; downloadId?: string | null; socialPostId?: string | null; filePath?: string | null };
    const plans: Plan[] = [];
    for (const inputId of ids) {
      let tracked: Awaited<ReturnType<typeof state.getPost>> = null;
      if (state.stateConfigured()) {
        tracked = (await state.getPost(inputId).catch(() => null)) ?? (await state.getPostByXPostId(inputId).catch(() => null));
      }
      const download = tracked?.download_id && state.stateConfigured()
        ? await state.getDownload(tracked.download_id).catch(() => null) : null;
      plans.push({
        inputId, xPostId: tracked?.x_post_id ?? inputId, trackedId: tracked?.id,
        downloadId: tracked?.download_id ?? null, socialPostId: tracked?.social_post_id ?? null,
        filePath: download?.file_path ?? null,
      });
    }
    if (flags.dryRun) {
      for (const p of plans) console.log(`[planned] input=${p.inputId} xPost=${p.xPostId} socialPost=${p.socialPostId ?? "-"} file=${p.filePath ?? "-"}`);
      return 0;
    }
    const { removeLocalFile } = await import("../src/lib/x-video-workflows");
    const { deletePostById } = await import("../src/lib/social-store");
    const ctx = await launchBrowser(flags.headless);
    const page = await ctx.newPage();
    let deleted = 0;
    try {
      const handle = await ensureLoggedIn(page, flags.loginTimeoutSec, flags.headless);
      if (!handle) { console.error("Not logged in to X. Run login first."); return 2; }
      for (const p of plans) {
        try {
          await deleteOne(page, p.xPostId);
          deleted++;
          if (p.trackedId && state.stateConfigured()) await state.updatePost(p.trackedId, { status: "deleted" }).catch(() => {});
          if (p.downloadId && state.stateConfigured()) await state.updateDownload(p.downloadId, { status: "deleted" }).catch(() => {});
          if (p.socialPostId) await deletePostById(p.socialPostId).catch(() => {});
          const removed = removeLocalFile(p.filePath, flags.downloadDir);
          console.log(`[deleted] xPost=${p.xPostId} fileRemoved=${removed}`);
        } catch (err) {
          console.log(`[failed] xPost=${p.xPostId} error=${err instanceof Error ? err.message : String(err)}`);
        }
        await jitter();
      }
    } finally {
      await ctx.close().catch(() => {});
    }
    return deleted === plans.length ? 0 : 1;
  }

  // ---------- login ----------
  if (command === "login") {
    const ctx = await launchBrowser(false);
    const page = await ctx.newPage();
    try {
      const handle = await ensureLoggedIn(page, flags.loginTimeoutSec, false);
      if (!handle) { console.error(`Still not logged in after ${flags.loginTimeoutSec}s. Re-run login and complete sign-in in the window.`); return 2; }
      console.log(`Logged in as @${handle}. Session saved in ${PROFILE_DIR} — scrape/post/delete will reuse it.`);
      return 0;
    } finally {
      await ctx.close().catch(() => {});
    }
  }

  // ---------- scrape ----------
  if (command === "scrape") {
    const { scrapeXVideos, parseXUrl, interestAccountUrls } = await import("../src/lib/x-video-scraper");
    const inputs = [...flags.urls, ...(flags.interests ? interestAccountUrls() : [])];
    if (!inputs.length) { console.error(`scrape needs --url or --interests.\n\n${HELP}`); return 2; }
    const directPostUrls: string[] = [];
    const accounts: string[] = [];
    for (const input of inputs) {
      const parsed = parseXUrl(input);
      if (parsed?.type === "post") directPostUrls.push(/^https?:/.test(input) ? input : `https://x.com/i/status/${parsed.postId}`);
      else if (parsed?.type === "account") accounts.push(parsed.username);
      else directPostUrls.push(input);
    }
    const collected: string[] = [...directPostUrls];
    if (accounts.length) {
      if (flags.dryRun) {
        // Dry-run discovery without a browser would need a logged-in session;
        // report the plan instead of launching anything.
        for (const a of accounts) console.log(`[planned] would visit https://x.com/${a}/media and scrape up to ${flags.maxResults ?? 5} posts`);
        if (directPostUrls.length) console.log(`[planned] would scrape ${directPostUrls.length} post URL(s) directly`);
        return 0;
      }
      const ctx = await launchBrowser(flags.headless);
      const page = await ctx.newPage();
      try {
        const handle = await ensureLoggedIn(page, flags.loginTimeoutSec, flags.headless);
        if (!handle) { console.error("Not logged in to X. Run `npm run x-video-browser -- login` first."); return 2; }
        for (const acct of accounts) {
          try {
            const urls = await collectMediaPostUrls(page, acct, flags.maxResults ?? 5);
            console.log(`@${acct}: collected ${urls.length} media post(s)`);
            collected.push(...urls);
          } catch (err) {
            console.log(`@${acct}: collection failed (${err instanceof Error ? err.message : String(err)})`);
          }
          await jitter();
        }
      } finally {
        await ctx.close().catch(() => {});
      }
    }
    if (!collected.length) { console.log("No posts collected."); return 0; }
    const results = await scrapeXVideos(collected, { dryRun: flags.dryRun, downloadDir: flags.downloadDir });
    for (const r of results) {
      console.log(`[${r.status}] post=${r.sourcePostId || "-"} author=@${r.author ?? "-"}${r.error ? ` error=${r.error}` : ""}`);
    }
    const failed = results.filter((r) => r.status === "failed").length;
    console.log(JSON.stringify({ command, total: results.length, completed: results.filter((r) => r.status === "completed").length, skipped: results.filter((r) => r.status === "skipped").length, failed }, null, 2));
    return failed && results.every((r) => r.status === "failed") ? 1 : 0;
  }

  console.error(`Unknown command: ${command}\n\n${HELP}`);
  return 2;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
