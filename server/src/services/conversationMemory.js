import { getConversations, setConversations } from "../lib/store.js";

function nowIso() {
  return new Date().toISOString();
}

export async function getHistory(sessionId) {
  const data = await getConversations();
  return Array.isArray(data?.[sessionId]) ? data[sessionId] : [];
}

export async function appendConversationTurn({ sessionId, userMessage, assistantMessage, language }) {
  const data = await getConversations();
  const existing = Array.isArray(data?.[sessionId]) ? data[sessionId] : [];
  const maxHistory = Number(process.env.MAX_HISTORY_MESSAGES || 12);

  const next = [
    ...existing,
    { role: "user", content: userMessage, language, at: nowIso() },
    { role: "assistant", content: assistantMessage, language, at: nowIso() }
  ].slice(-maxHistory);

  data[sessionId] = next;
  await setConversations(data);
}