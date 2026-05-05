import { getAnalytics, setAnalytics } from "../lib/store.js";

function normalizeQuestion(question) {
  return String(question || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function bump(map, key, by = 1) {
  if (!key) return;
  map[key] = (map[key] || 0) + by;
}

export async function recordChatEvent({ question, intent, language, answered, sessionId }) {
  const analytics = await getAnalytics();

  analytics.overall.totalChats += 1;
  if (answered) analytics.overall.answered += 1;
  else analytics.overall.unanswered += 1;

  bump(analytics.intents, intent || "general", 1);
  bump(analytics.languages, language || "en", 1);

  const normalized = normalizeQuestion(question);
  if (normalized) bump(analytics.topQuestions, normalized, 1);

  if (!answered) {
    analytics.unansweredQuestions.push({
      question: String(question || "").trim(),
      intent: intent || "general",
      language: language || "en",
      sessionId,
      at: new Date().toISOString()
    });
    analytics.unansweredQuestions = analytics.unansweredQuestions.slice(-100);
  }

  analytics.updatedAt = new Date().toISOString();
  await setAnalytics(analytics);
}

function sortedEntries(map) {
  return Object.entries(map || {}).sort((a, b) => b[1] - a[1]);
}

export async function getAnalyticsSummary({ limit = 10 } = {}) {
  const analytics = await getAnalytics();

  return {
    overall: analytics.overall,
    topIntents: sortedEntries(analytics.intents).slice(0, limit).map(([intent, count]) => ({ intent, count })),
    languageUsage: sortedEntries(analytics.languages).map(([language, count]) => ({ language, count })),
    topQuestions: sortedEntries(analytics.topQuestions).slice(0, limit).map(([question, count]) => ({ question, count })),
    unansweredQuestions: (analytics.unansweredQuestions || []).slice(-limit).reverse(),
    updatedAt: analytics.updatedAt
  };
}