import fs from "fs/promises";
import path from "path";

const dataDir = path.resolve(process.cwd(), "data");
const pagesPath = path.join(dataDir, "pages.json");
const chunksPath = path.join(dataDir, "chunks.json");
const statePath = path.join(dataDir, "state.json");
const conversationsPath = path.join(dataDir, "conversations.json");
const analyticsPath = path.join(dataDir, "analytics.json");

async function ensureDataDir() {
  await fs.mkdir(dataDir, { recursive: true });
}

async function readJson(filePath, fallback) {
  try {
    const text = await fs.readFile(filePath, "utf-8");
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, data) {
  await ensureDataDir();
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8");
}

export async function getPages() {
  return readJson(pagesPath, []);
}

export async function setPages(pages) {
  await writeJson(pagesPath, pages);
}

export async function getChunks() {
  return readJson(chunksPath, []);
}

export async function setChunks(chunks) {
  await writeJson(chunksPath, chunks);
}

export async function getState() {
  return readJson(statePath, { lastCrawlAt: null, checksums: {} });
}

export async function setState(state) {
  await writeJson(statePath, state);
}

export async function getConversations() {
  return readJson(conversationsPath, {});
}

export async function setConversations(conversations) {
  await writeJson(conversationsPath, conversations);
}

export async function getAnalytics() {
  return readJson(analyticsPath, {
    overall: { totalChats: 0, answered: 0, unanswered: 0 },
    intents: {},
    languages: {},
    topQuestions: {},
    unansweredQuestions: [],
    updatedAt: null
  });
}

export async function setAnalytics(analytics) {
  await writeJson(analyticsPath, analytics);
}
