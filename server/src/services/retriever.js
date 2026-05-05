const STOP_WORDS = new Set([
  "about", "after", "again", "also", "and", "are", "can", "for", "from", "have", "how", "into",
  "more", "news", "not", "our", "that", "the", "their", "there", "this", "what", "when", "where",
  "which", "who", "with", "your", "you", "will", "page", "website", "college",
  "please", "kindly", "tell", "share", "need", "want", "know", "help",
  "क्या", "कृपया", "बताओ", "बताइए", "मुझे", "हम", "और", "कौन", "कैसे",
  "काय", "कृपया", "सांगा", "मला", "आम्ही", "आहे", "आहेत", "कोणते", "कसे"
]);

function normalizeQuery(query) {
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function countOccurrences(text, term) {
  return text.split(term).length - 1;
}

function scoreChunk(chunk, terms, phrase) {
  const title = (chunk.title || "").toLowerCase();
  const url = (chunk.url || "").toLowerCase();
  const content = (chunk.content || "").toLowerCase();
  const tokens = `${title} ${content}`.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

  let score = 0;
  let matchedTerms = 0;

  for (const term of terms) {
    const inTitle = countOccurrences(title, term);
    const inUrl = countOccurrences(url, term);
    const inContent = countOccurrences(content, term);

    if (inTitle + inUrl + inContent > 0) matchedTerms += 1;
    score += inTitle * 8 + inUrl * 5 + inContent;

    // Lightweight fuzzy match for misspelled words in natural queries (latin script).
    if (!inTitle && !inUrl && !inContent && /^[a-z0-9]+$/i.test(term) && term.length >= 4) {
      const fuzzyHit = tokens.some((token) =>
        token.length >= 4 && (token.startsWith(term.slice(0, 4)) || term.startsWith(token.slice(0, 4)))
      );
      if (fuzzyHit) score += 1.5;
    }
  }

  if (phrase && phrase.length > 4) {
    if (title.includes(phrase)) score += 14;
    if (url.includes(phrase.replace(/\s+/g, "-"))) score += 10;
    if (content.includes(phrase)) score += 4;
  }

  if (terms.length > 0) {
    score += (matchedTerms / terms.length) * 8;
  }

  return score;
}

export function retrieveTopChunks(chunks, query, k = 6) {
  const terms = normalizeQuery(query);
  const phrase = terms.join(" ").trim();

  if (!terms.length) {
    return chunks.slice(0, k);
  }

  return chunks
    .map((chunk) => ({ chunk, score: scoreChunk(chunk, terms, phrase) }))
    .filter((x) => x.score >= 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.chunk);
}
