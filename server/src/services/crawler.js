import crypto from "crypto";
import * as cheerio from "cheerio";
import { cleanText, splitIntoChunks } from "../lib/text.js";

function sha256(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function isSameDomain(url, base) {
  try {
    const u = new URL(url);
    const b = new URL(base);
    return u.hostname === b.hostname;
  } catch {
    return false;
  }
}

function normalizeUrl(url) {
  const u = new URL(url);
  u.hash = "";
  return u.toString();
}

function isCrawlableUrl(url) {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    return ![
      ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip", ".rar", ".png", ".jpg",
      ".jpeg", ".gif", ".webp", ".svg", ".mp4", ".mp3"
    ].some((ext) => pathname.endsWith(ext));
  } catch {
    return false;
  }
}

async function fetchPage(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "CollegeBotCrawler/1.0"
    }
  });

  if (!res.ok) {
    throw new Error(`Fetch failed ${res.status} for ${url}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const rawBodyText = cleanText($("body").text());

  const links = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    try {
      const absolute = new URL(href, url).toString();
      links.push(absolute);
    } catch {
      // Ignore invalid href values.
    }
  });

  $("script, style, noscript, svg, iframe").remove();
  $("header, nav, footer, aside, form, button").remove();
  $("[class*=menu], [id*=menu], [class*=nav], [id*=nav], [class*=footer], [id*=footer]").remove();

  const mainText = cleanText($("main").text());
  const articleText = cleanText($("article").text());
  const contentAreaText = cleanText($(".entry-content, .post-content, .content, .page-content").text());
  const semanticText = cleanText(
    $("main h1, main h2, main h3, main h4, main h5, main h6, main p, main li, main td, main th, main blockquote, article h1, article h2, article h3, article h4, article h5, article h6, article p, article li, article td, article th, article blockquote, .entry-content h1, .entry-content h2, .entry-content h3, .entry-content h4, .entry-content h5, .entry-content h6, .entry-content p, .entry-content li, .entry-content td, .entry-content th, .entry-content blockquote, .post-content h1, .post-content h2, .post-content h3, .post-content h4, .post-content h5, .post-content h6, .post-content p, .post-content li, .post-content td, .post-content th, .post-content blockquote")
      .text()
  );
  const title = cleanText($("title").text()) || url;
  const bodyText = cleanText([semanticText, articleText, contentAreaText, mainText, rawBodyText].find((text) => text && text.length > 200) || rawBodyText);

  const cleanedText = bodyText
    .split(/\n+/)
    .map((line) => cleanText(line))
    .filter((line) => line.length > 18)
    .filter((line) => {
      const lower = line.toLowerCase();
      const navSignals = ["home", "about", "gallery", "contact", "menu", "login", "notice", "placement"];
      const signalHits = navSignals.filter((word) => lower.includes(word)).length;
      const codeSignals = [
        "original\":{", "breakpoints", "enable_html_content", "display:none", "filterable", "sortable",
        "data_type", "timeformat", "dateformat", "module-menu", "tb_", "ninja_", "class=", "style=", "font-"
      ];
      const codeHits = codeSignals.filter((word) => lower.includes(word)).length;
      const symbolRatio = (line.match(/[^\p{L}\p{N}\s]/gu) || []).length / Math.max(line.length, 1);

      return (signalHits < 3 || line.length > 140) && codeHits < 2 && symbolRatio < 0.35;
    })
    .join("\n");

  const finalText = cleanedText.length >= 180 ? cleanedText : rawBodyText;

  return {
    url,
    title,
    text: finalText,
    checksum: sha256(finalText),
    links
  };
}

export async function crawlSite({ siteUrl, maxPages = 50 }) {
  const queue = [normalizeUrl(siteUrl)];
  const visited = new Set();
  const pages = [];

  while (queue.length > 0 && pages.length < maxPages) {
    const current = queue.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);

    try {
      const page = await fetchPage(current);
      pages.push({
        url: page.url,
        title: page.title,
        text: page.text,
        checksum: page.checksum,
        crawledAt: new Date().toISOString()
      });

      for (const link of page.links) {
        if (!isSameDomain(link, siteUrl)) continue;
        if (!isCrawlableUrl(link)) continue;
        const normalized = normalizeUrl(link);
        if (!visited.has(normalized)) queue.push(normalized);
      }
    } catch {
      // Continue crawling remaining pages.
    }
  }

  const chunks = pages.flatMap((p) =>
    splitIntoChunks(p.text).map((chunk, idx) => ({
      id: `${p.url}#${idx}`,
      url: p.url,
      title: p.title,
      content: chunk
    }))
  );

  return { pages, chunks };
}
