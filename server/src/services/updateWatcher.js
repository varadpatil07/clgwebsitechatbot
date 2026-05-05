import { crawlSite } from "./crawler.js";
import { getPages, getState, setChunks, setPages, setState } from "../lib/store.js";

const clients = new Set();
let timer = null;

function broadcast(event) {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const res of clients) {
    res.write(payload);
  }
}

function detectChanges(oldPages, newPages) {
  const oldMap = new Map(oldPages.map((p) => [p.url, p.checksum]));
  const changes = [];

  for (const page of newPages) {
    if (!oldMap.has(page.url)) {
      changes.push({ type: "new", url: page.url, title: page.title });
      continue;
    }

    if (oldMap.get(page.url) !== page.checksum) {
      changes.push({ type: "updated", url: page.url, title: page.title });
    }
  }

  return changes;
}

export function registerUpdatesSSE(req, res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  res.write(`data: ${JSON.stringify({ type: "connected", at: new Date().toISOString() })}\n\n`);
  clients.add(res);

  req.on("close", () => {
    clients.delete(res);
  });
}

export async function crawlAndBroadcast(config) {
  const oldPages = await getPages();
  const { pages, chunks } = await crawlSite(config);
  await setPages(pages);
  await setChunks(chunks);

  const changes = detectChanges(oldPages, pages);
  const state = await getState();
  state.lastCrawlAt = new Date().toISOString();
  state.checksums = Object.fromEntries(pages.map((p) => [p.url, p.checksum]));
  await setState(state);

  if (changes.length) {
    broadcast({ type: "site_changes", changes, at: state.lastCrawlAt });
  }

  return { pages: pages.length, chunks: chunks.length, changes };
}

export function startWatcher(config) {
  const interval = Number(process.env.POLL_INTERVAL_MS || 300000);
  if (timer) clearInterval(timer);

  timer = setInterval(async () => {
    try {
      await crawlAndBroadcast(config);
    } catch {
      // Keep polling even if one cycle fails.
    }
  }, interval);
}
