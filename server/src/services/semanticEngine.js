/**
 * Custom Semantic Intelligence Engine (No GPT needed!)
 * Uses TF-IDF, cosine similarity, and extractive summarization
 * for smart Q&A without depending on LLMs
 */

import { getChunks } from "../lib/store.js";

// Calculate term frequency
function calculateTF(text) {
  const tokens = text.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const tf = {};
  const total = tokens.length || 1;

  for (const token of tokens) {
    tf[token] = (tf[token] || 0) + 1 / total;
  }

  return tf;
}

// Calculate IDF across all documents
async function calculateIDF(term) {
  const chunks = await getChunks();
  let docsWithTerm = 0;

  for (const chunk of chunks) {
    const content = (chunk.content || "").toLowerCase();
    if (content.includes(term.toLowerCase())) {
      docsWithTerm++;
    }
  }

  const totalDocs = Math.max(chunks.length, 1);
  return Math.log(totalDocs / Math.max(docsWithTerm, 1));
}

// TF-IDF scoring for a query
async function getTFIDFScores(query) {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter(t => t.length > 2);
  
  const scores = {};

  for (const term of terms) {
    const idf = await calculateIDF(term);
    scores[term] = idf;
  }

  return scores;
}

// Cosine similarity between two texts (improved)
function cosineSimilarity(text1, text2) {
  // Clean and tokenize
  const clean = (text) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter(t => t.length > 2);

  const tokens1 = new Set(clean(text1));
  const tokens2 = new Set(clean(text2));

  if (tokens1.size === 0 || tokens2.size === 0) return 0;

  // Calculate Jaccard similarity + term frequency boost
  let intersection = 0;
  for (const token of tokens1) {
    if (tokens2.has(token)) intersection++;
  }

  const union = tokens1.size + tokens2.size - intersection;
  const jaccardSim = intersection / Math.max(union, 1);

  // Boost for key match terms (admission, placement, fee, etc.)
  const keyTerms = ["admission", "placement", "recruitment", "fee", "fees", "course", "department", "exam"];
  let keyBoost = 0;
  for (const term of keyTerms) {
    if (tokens1.has(term) && tokens2.has(term)) keyBoost += 0.2;
  }

  return Math.min(jaccardSim + keyBoost, 1.0);
}

// Check if content looks like noise
function isNoisyContent(text) {
  const noiseTerms = [
    '"@context"', '"@type"', 'schema.org', 'datePublished', 'JSON.stringify',
    '&#8216;', '&#8217;', 'webpackJsonp', 'href=', 'onClick=', 'css', '{',
    'display:', 'padding:', 'margin:', 'color:', '@media', 'px }', '{}'
  ];

  if (noiseTerms.some(term => text.includes(term))) return true;
  
  // Check for CSS patterns
  if (/\{[^}]*:.*px/.test(text) || /@media/.test(text)) return true;
  
  // Check for menu/navigation patterns
  if (/menu|navigation|navbar|dropdown|sidebar/i.test(text)) return true;
  
  const symbolCount = (text.match(/[<>{}\"\']/g) || []).length;
  return symbolCount / Math.max(text.length, 1) > 0.15;
}

// Find semantically similar questions in existing content
async function findSimilarQuestions(question) {
  const chunks = await getChunks();
  const similarities = [];

  for (const chunk of chunks) {
    // Skip obviously noisy content
    if (isNoisyContent(chunk.content || "")) continue;

    const title = chunk.title || "";
    const content = (chunk.content || "").substring(0, 500); // Use first 500 chars only
    
    // Check title similarity (often contains Q&A patterns)
    const titleSim = cosineSimilarity(question, title);
    const contentSim = cosineSimilarity(question, content);
    
    // Weighted combination
    const avgSim = titleSim > 0.4 ? titleSim : (titleSim * 0.3 + contentSim * 0.7);
    
    if (avgSim > 0.2) {
      similarities.push({
        ...chunk,
        similarity: avgSim,
        titleRelevance: titleSim,
        contentSnippet: content
      });
    }
  }

  return similarities.sort((a, b) => b.similarity - a.similarity).slice(0, 6);
}

// Extract most informative sentences using TF-IDF
async function extractKeySentences(text, numSentences = 4) {
  const sentences = text
    .split(/[.!?।]+/)
    .map(s => s.trim())
    // Remove list artifacts and clean
    .map(s => s.replace(/^[a-z0-9]+\.\s+/, "").trim())
    .filter(s => {
      if (s.length < 20 || s.length > 280) return false;
      // Filter out noise and artifacts
      if (isNoisyContent(s)) return false;
      if (/^[a-z0-9]+\s*[.)]/.test(s)) return false; // Still has artifact
      if (/^Shinde College|^Dr\. A\.D/.test(s)) return false; // Common header
      // Must have substance
      if (!/[a-z]{4,}/i.test(s)) return false;
      return true;
    });

  if (sentences.length === 0) return [];

  // Score sentences by unique important terms
  const tfidfScores = await getTFIDFScores(text);
  const sentenceScores = sentences.map(sentence => {
    let score = 0;
    const tokens = sentence.toLowerCase().split(/\s+/);

    for (const token of tokens) {
      if (tfidfScores[token]) {
        score += tfidfScores[token];
      }
    }

    // Prefer sentences at the beginning
    const position = sentences.indexOf(sentence);
    if (position < 2) score += 1.0;
    if (position < 5) score += 0.5;

    // Prefer longer, more complete sentences
    if (sentence.length > 80) score += 0.5;

    return { sentence, score };
  });

  return sentenceScores
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, numSentences)
    .map(s => s.sentence);
}

// Answer based on semantic understanding
export async function generateSemanticAnswer(question) {
  // Step 1: Find similar questions in existing content
  const similarDocs = await findSimilarQuestions(question);

  if (!similarDocs.length || similarDocs[0].similarity < 0.25) {
    return null; // No good matches, use fallback
  }

  // Step 2: Extract key sentences from top matches
  const allKeySentences = [];

  for (const doc of similarDocs.slice(0, 4)) {
    if (isNoisyContent(doc.content || "")) continue;
    
    const keySentences = await extractKeySentences(doc.content || "", 2);
    for (const sentence of keySentences) {
      // Don't add duplicate sentences
      const isDuplicate = allKeySentences.some(
        s => s.sentence.substring(0, 40) === sentence.substring(0, 40)
      );
      if (!isDuplicate) {
        allKeySentences.push({ sentence, source: doc.title, url: doc.url });
      }
    }
  }

  if (allKeySentences.length === 0) {
    return null;
  }

  // Step 3: Re-score sentences based on query relevance
  const queryTerms = question
    .toLowerCase()
    .split(/\s+/)
    .filter(t => t.length > 2);

  const scoredSentences = allKeySentences.map(({ sentence, source, url }) => {
    let score = 0;
    const lower = sentence.toLowerCase();

    // Match query terms
    for (const term of queryTerms) {
      const matches = (lower.match(new RegExp(`\\b${term}\\b`, "gi")) || []).length;
      score += matches * 2;
    }

    // Prefer longer sentences with structure
    if (sentence.length > 60) score += 1;
    if (/[,;:]/.test(sentence)) score += 0.5;

    return { sentence, score, source, url };
  });

  const topSentences = scoredSentences
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .filter(s => s.score > 0);

  if (topSentences.length === 0) {
    return null;
  }

  // Step 4: Return structured answer
  return {
    sentences: topSentences,
    confidence: Math.min((similarDocs[0]?.similarity || 0.3) * 100, 100)
  };
}

// Build common Q&A patterns from content (learns over time)
export async function extractCommonPatterns() {
  const chunks = await getChunks();
  const patterns = new Map();

  for (const chunk of chunks) {
    const title = chunk.title || "";
    
    // Extract question-like titles
    if (/\?|how|what|why|when|where|who/.test(title.toLowerCase())) {
      const key = title.toLowerCase().substring(0, 50);
      patterns.set(key, {
        question: title,
        sources: [{ title: chunk.title, url: chunk.url }]
      });
    }
  }

  return patterns;
}

// Smart answer ranking - consider multiple factors
export async function rankAnswers(question, candidates) {
  const queryLength = question.split(/\s+/).length;
  
  return candidates
    .map(candidate => {
      let score = candidate.score || 0;

      // Prefer candidates that match query specificity
      const candLength = candidate.sentence.split(/\s+/).length;
      const lengthRatio = Math.min(candLength / queryLength, 1.5);
      score *= lengthRatio;

      // Boost if contains numbers (often more specific)
      if (/\d+/.test(candidate.sentence)) score += 1;

      // Penalty for generic words
      const genericWords = ["the ", "a ", "is ", "are ", "this ", "that "];
      const genericCount = genericWords.filter(w => 
        candidate.sentence.toLowerCase().includes(w)
      ).length;
      score -= genericCount * 0.1;

      return { ...candidate, finalScore: score };
    })
    .sort((a, b) => b.finalScore - a.finalScore);
}
