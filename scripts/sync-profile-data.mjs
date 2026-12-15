import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "../src/data/generated-snapshot.json");
const GITHUB_USER = "dengyie";
const RSS_URL = "https://share.mangoqwq.com/blog/rss.xml";
const WEEKS_WINDOW = 16;

function decodeXmlEntities(text) {
  if (!text) return "";
  const stripped = text.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1").trim();
  return stripped
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readExistingSnapshot() {
  if (!fs.existsSync(OUT_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(OUT_PATH, "utf8"));
  } catch {
    return null;
  }
}

async function fetchText(url, headers = {}) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "mango-home-sync/1.0",
      ...headers,
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

async function fetchJson(url) {
  const text = await fetchText(url, { Accept: "application/vnd.github+json" });
  return JSON.parse(text);
}

async function syncGithubProfile() {
  const user = await fetchJson(`https://api.github.com/users/${GITHUB_USER}`);
  let page = 1;
  let totalStars = 0;
  let fetchedRepos = 0;
  while (page <= 5) {
    const repos = await fetchJson(
      `https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&type=owner&sort=updated&page=${page}`
    );
    if (!Array.isArray(repos) || repos.length === 0) break;
    fetchedRepos += repos.length;
    for (const r of repos) {
      if (typeof r?.stargazers_count === "number") {
        totalStars += r.stargazers_count;
      }
    }
    if (repos.length < 100) break;
    page += 1;
  }

  return {
    handle: GITHUB_USER,
    publicRepos: typeof user?.public_repos === "number" ? user.public_repos : fetchedRepos,
    followers: typeof user?.followers === "number" ? user.followers : 0,
    totalStars,
  };
}

function computeStreaks(sortedCells) {
  let best = 0;
  let run = 0;
  for (const c of sortedCells) {
    if (c.level > 0) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }

  let current = 0;
  let idx = sortedCells.length - 1;
  if (idx >= 0 && sortedCells[idx].level === 0) {
    idx -= 1;
  }
  while (idx >= 0 && sortedCells[idx].level > 0) {
    current += 1;
    idx -= 1;
  }
  return { current, best };
}

function buildMondayAlignedWindow(sortedCells, weeks = WEEKS_WINDOW) {
  if (sortedCells.length === 0) {
    return { cells: [], windowDays: 0, activeDays: 0 };
  }
  const approxStart = Math.max(0, sortedCells.length - weeks * 7);
  let startIdx = approxStart;
  while (startIdx < sortedCells.length) {
    const d = new Date(`${sortedCells[startIdx].date}T00:00:00Z`);
    const mondayOffset = (d.getUTCDay() + 6) % 7;
    if (mondayOffset === 0) break;
    startIdx += 1;
  }

  if (startIdx >= sortedCells.length) {
    startIdx = approxStart;
  }

  const sliced = sortedCells.slice(startIdx);
  const firstDate = new Date(`${sliced[0].date}T00:00:00Z`);
  const leadPad = (firstDate.getUTCDay() + 6) % 7;
  const cells = [];

  for (let i = 0; i < leadPad; i += 1) {
    cells.push({ date: `pad-${i}`, level: 0, placeholder: true });
  }
  let activeDays = 0;
  for (const item of sliced) {
    if (item.level > 0) activeDays += 1;
    cells.push({
      date: item.date,
      level: item.level,
      note: item.level > 0 ? `活跃等级 ${item.level}/4` : "无公开提交",
    });
  }

  return {
    cells,
    windowDays: sliced.length,
    activeDays,
  };
}

async function syncGithubContributions() {
  const html = await fetchText(`https://github.com/users/${GITHUB_USER}/contributions`);
  const totalMatch = html.match(/([\d,]+)\s+contributions\s+in\s+the\s+last\s+year/i);
  const yearlyContributions = totalMatch
    ? Number(totalMatch[1].replace(/,/g, ""))
    : 0;

  const tdMatches = html.matchAll(/<td\b[^>]*>/gi);
  const byDate = new Map();
  for (const m of tdMatches) {
    const tag = m[0];
    const dateM = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/i);
    const levelM = tag.match(/data-level="(\d)"/i);
    if (dateM && levelM) {
      byDate.set(dateM[1], Number(levelM[1]));
    }
  }

  const sortedCells = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, level]) => ({ date, level }));

  if (sortedCells.length === 0) {
    throw new Error("No contribution calendar cells parsed");
  }

  const streaks = computeStreaks(sortedCells);
  const windowData = buildMondayAlignedWindow(sortedCells, WEEKS_WINDOW);

  return {
    yearlyContributions,
    currentStreak: streaks.current,
    bestStreak: streaks.best,
    windowDays: windowData.windowDays,
    activeDays: windowData.activeDays,
    cells: windowData.cells,
  };
}

function extractTag(block, tagName) {
  const m = block.match(new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i"));
  return m ? decodeXmlEntities(m[1]) : "";
}

function formatRssDate(raw) {
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toISOString().slice(0, 10);
}

async function syncBlogRss() {
  const xml = await fetchText(RSS_URL, { Accept: "application/rss+xml, application/xml, text/xml" });
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  const posts = [];
  for (const m of itemMatches) {
    const block = m[1];
    const title = extractTag(block, "title");
    const link = extractTag(block, "link");
    const summary = extractTag(block, "description");
    const pubDate = formatRssDate(extractTag(block, "pubDate"));
    const category = extractTag(block, "category") || "Article";
    if (title && link) {
      posts.push({
        id: link,
        title,
        link,
        summary,
        pubDate,
        category,
      });
    }
    if (posts.length >= 5) break;
  }
  if (posts.length === 0) {
    throw new Error("No RSS items parsed");
  }
  return posts;
}

async function main() {
  const existing = readExistingSnapshot() || {
    syncedAt: new Date().toISOString().slice(0, 10),
    github: {
      handle: GITHUB_USER,
      publicRepos: 0,
      followers: 0,
      totalStars: 0,
      yearlyContributions: 0,
      currentStreak: 0,
      bestStreak: 0,
      windowDays: 0,
      activeDays: 0,
      cells: [],
    },
    blogPosts: [],
  };

  let nextProfile = {
    handle: existing.github.handle,
    publicRepos: existing.github.publicRepos,
    followers: existing.github.followers,
    totalStars: existing.github.totalStars,
  };
  let nextContrib = {
    yearlyContributions: existing.github.yearlyContributions,
    currentStreak: existing.github.currentStreak,
    bestStreak: existing.github.bestStreak,
    windowDays: existing.github.windowDays,
    activeDays: existing.github.activeDays,
    cells: existing.github.cells,
  };
  let nextPosts = existing.blogPosts;

  try {
    nextProfile = await syncGithubProfile();
    console.log(
      `[sync] GitHub profile ok: repos=${nextProfile.publicRepos}, stars=${nextProfile.totalStars}, followers=${nextProfile.followers}`
    );
  } catch (err) {
    console.warn(`[sync] GitHub profile fetch skipped: ${err.message}`);
  }

  try {
    nextContrib = await syncGithubContributions();
    console.log(
      `[sync] GitHub contributions ok: yearly=${nextContrib.yearlyContributions}, streak=${nextContrib.currentStreak}, best=${nextContrib.bestStreak}, cells=${nextContrib.cells.length}`
    );
  } catch (err) {
    console.warn(`[sync] GitHub contributions fetch skipped: ${err.message}`);
  }

  try {
    nextPosts = await syncBlogRss();
    console.log(`[sync] Blog RSS ok: posts=${nextPosts.length}`);
  } catch (err) {
    console.warn(`[sync] Blog RSS fetch skipped: ${err.message}`);
  }

  const snapshot = {
    syncedAt: new Date().toISOString().slice(0, 10),
    github: {
      ...nextProfile,
      ...nextContrib,
    },
    blogPosts: nextPosts,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  console.log(`[sync] Wrote ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
