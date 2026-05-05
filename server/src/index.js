import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { getChunks, getState } from "./lib/store.js";
import { retrieveTopChunks } from "./services/retriever.js";
import { generateAnswer } from "./services/ai.js";
import { detectLanguage, localizedText } from "./services/language.js";
import { appendConversationTurn, getHistory } from "./services/conversationMemory.js";
import { buildIntentAwareQuery, detectIntent, filterChunksByIntent, isBroadWebsiteQuery } from "./services/intentRouter.js";
import { getAnalyticsSummary, recordChatEvent } from "./services/analytics.js";
import { buildExpandedQuery } from "./services/queryUnderstanding.js";
import { crawlAndBroadcast, registerUpdatesSSE, startWatcher } from "./services/updateWatcher.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDir = path.resolve(__dirname, "../../client");

app.use(express.static(clientDir));

const config = {
  siteUrl: process.env.SITE_URL || "https://www.adshindecoe.edu.in/",
  maxPages: Number(process.env.MAX_PAGES || 50)
};

function unauthorized(res) {
  return res.status(401).json({ error: "unauthorized" });
}

function verifyAdmin(req, res) {
  const requiredKey = process.env.ADMIN_API_KEY;
  if (!requiredKey) return true;

  const provided = String(req.headers["x-admin-key"] || "").trim();
  if (!provided || provided !== requiredKey) {
    unauthorized(res);
    return false;
  }

  return true;
}

app.get("/health", async (_, res) => {
  const state = await getState();
  res.json({ ok: true, state });
});

app.post("/api/chat", async (req, res) => {
  try {
    const question = String(req.body?.question || "").trim();
    const requestedSessionId = String(req.body?.sessionId || "").trim();
    const sessionId = requestedSessionId || crypto.randomUUID();
    if (!question) return res.status(400).json({ error: "question is required" });

    const language = detectLanguage(question);

    const history = await getHistory(sessionId);
    const recentUserTurns = history
      .filter((x) => x.role === "user")
      .slice(-2)
      .map((x) => x.content)
      .join(" ");
    const intent = detectIntent(question);

    if (intent === "smalltalk") {
      const answer = { answer: localizedText(language, "smallTalk"), citations: [] };
      await appendConversationTurn({
        sessionId,
        userMessage: question,
        assistantMessage: answer.answer,
        language
      });
      await recordChatEvent({
        question,
        intent,
        language,
        answered: false,
        sessionId
      });

      return res.json({
        ...answer,
        sessionId,
        language,
        intent
      });
    }

    if (intent === "creator") {
      const answer = { answer: localizedText(language, "creatorInfo"), citations: [] };
      await appendConversationTurn({
        sessionId,
        userMessage: question,
        assistantMessage: answer.answer,
        language
      });
      await recordChatEvent({
        question,
        intent,
        language,
        answered: false,
        sessionId
      });

      return res.json({
        ...answer,
        sessionId,
        language,
        intent
      });
    }

    const combinedQuery = `${recentUserTurns} ${question}`.trim();
    const expandedQuery = buildExpandedQuery(combinedQuery);
    const retrievalQuery = buildIntentAwareQuery(expandedQuery, intent);
    const broadQuery = isBroadWebsiteQuery(question);
    const branchQuery = /(cse|cs\b|computer science|aiml|ai\s*ml|ai\/ml|artificial intelligence|machine learning)/i.test(question);
    const syllabusQuery = /(syllabus|curriculum|credit structure|course structure)/i.test(question);
    const principalQuery = /(current principal|principal name|who is principal|principal of college|principal contact|principal email|principal phone)/i.test(question);
    const leadershipQuery = /(chairman|chairperson|president|secretary|governing body|leadership|management|current chairman|current president)/i.test(question);
    const contactQuery = /(contact|contacts|phone|email|address|location|office)/i.test(question);

    const chunks = await getChunks();
    const scopedChunks = broadQuery ? chunks : filterChunksByIntent(chunks, intent);
    const principalChunks = principalQuery
      ? chunks.filter((chunk) => {
          const text = `${chunk.title || ""} ${chunk.url || ""} ${chunk.content || ""}`.toLowerCase();
          return /principal|administration team|administrative office|message\/dr-dinkar-vishnu-ghewade|administration-staff\/dr-dinkar-v-ghewade/.test(text) && !/committee|committees|gallery|alumni|hod|head of department|research overview/.test(text);
        })
      : [];
    const contactChunks = contactQuery
      ? chunks
        .map((chunk) => {
          const text = `${chunk.title || ""} ${chunk.url || ""} ${chunk.content || ""}`.toLowerCase();
          const looksWrongSection = /committee|committees|gallery|alumni|hod|head of department|research overview/.test(text);
          if (looksWrongSection) return null;

          const hasExplicitContactInfo = /contact details|principal@|@adshindecoe\.edu\.in|@dadscoe\.edu\.in|\b(?:\+91\s*)?\d{10}\b|guddai|bhadgaon|gadhinglaj/.test(text);
          const isDedicatedContactPage = /contact-us\/administrative-office|administrative office/.test(text);
          const mentionsPrincipalOrOffice = /principal|administration team|administration-staff\/dr-dinkar-v-ghewade|message\/dr-dinkar-vishnu-ghewade|office/.test(text);

          const score = (hasExplicitContactInfo ? 10 : 0) + (isDedicatedContactPage ? 4 : 0) + (mentionsPrincipalOrOffice ? 1 : 0);
          return score > 0 ? { chunk, score } : null;
        })
        .filter(Boolean)
        .sort((left, right) => right.score - left.score)
        .map((entry) => entry.chunk)
      : [];
    const branchChunks = branchQuery
      ? chunks.filter((chunk) => {
          const text = `${chunk.title || ""} ${chunk.url || ""} ${chunk.content || ""}`.toLowerCase();
          return !/head of department|\bhod\b/.test(text) && /department\/computer-science-and-engineering|department\/electronics-and-computer-science|artificial intelligence and machine learning|computer science and engineering|electronics and computer science|courses offered|degree-departments/.test(text);
        })
      : [];
    const syllabusChunks = syllabusQuery
      ? chunks.filter((chunk) => {
          const title = String(chunk.title || "").toLowerCase();
          const url = String(chunk.url || "").toLowerCase();
          const content = String(chunk.content || "").toLowerCase();
          const meta = `${title} ${url}`;
          const explicitSyllabusSource = /(syllabus|curriculum|credit structure|assessment scheme|marking scheme|project guidelines|academic calendar|course_criteria_category|course criteria|degree)/.test(meta);
          const supportingContent = /(syllabus|curriculum|credit structure|assessment scheme|marking scheme|project guidelines|academic calendar)/.test(content);
          const looksLikeNoise = /photo gallery|gallery|testimonial|alumni|news and events|aqar|iqac|home-page-slider|\bhome\b/.test(`${meta} ${content}`);
          return (explicitSyllabusSource || supportingContent) && !looksLikeNoise;
        })
      : [];
    const leadershipChunks = leadershipQuery
      ? chunks.filter((chunk) => {
          const text = `${chunk.title || ""} ${chunk.url || ""} ${chunk.content || ""}`.toLowerCase();
          return /message_role\/president|message_role\/secretary|governing body|management|chairman|president|secretary/.test(text) && !/head of department|\bhod\b|gallery|alumni/.test(text);
        })
      : [];
    const retrievalChunks = syllabusChunks.length > 0 ? syllabusChunks : principalChunks.length > 0 ? principalChunks : contactChunks.length > 0 ? contactChunks : leadershipChunks.length > 0 ? leadershipChunks : branchChunks.length > 0 ? branchChunks : scopedChunks;
    const snippets = retrieveTopChunks(retrievalChunks, retrievalQuery, broadQuery ? 10 : syllabusQuery ? 10 : principalQuery ? 10 : contactQuery ? 10 : leadershipQuery ? 10 : branchQuery ? 10 : 6);
    const answer = await generateAnswer({ question, snippets, language, history });

    const answered = Array.isArray(answer.citations) && answer.citations.length > 0;
    await appendConversationTurn({
      sessionId,
      userMessage: question,
      assistantMessage: answer.answer,
      language
    });
    await recordChatEvent({
      question,
      intent,
      language,
      answered,
      sessionId
    });

    res.json({
      ...answer,
      sessionId,
      language,
      intent
    });
  } catch (err) {
    res.status(500).json({ error: "chat_failed", details: err.message });
  }
});

app.get("/api/admin/analytics", async (req, res) => {
  try {
    if (!verifyAdmin(req, res)) return;
    const limit = Number(req.query?.limit || 10);
    const summary = await getAnalyticsSummary({ limit: Number.isFinite(limit) ? Math.max(1, Math.min(limit, 100)) : 10 });
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: "analytics_failed", details: err.message });
  }
});

app.post("/api/reindex", async (_, res) => {
  try {
    const result = await crawlAndBroadcast(config);
    res.json({ ok: true, result });
  } catch (err) {
    res.status(500).json({ error: "reindex_failed", details: err.message });
  }
});

app.get("/api/updates", registerUpdatesSSE);

const port = Number(process.env.PORT || 4000);
app.listen(port, async () => {
  try {
    await crawlAndBroadcast(config);
  } catch {
    // Server should still boot even if first crawl fails.
  }
  startWatcher(config);
  console.log(`College chatbot server running on http://localhost:${port}`);
});
