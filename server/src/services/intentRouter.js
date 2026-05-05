import { extractLikelyTopics, normalizeQueryText } from "./queryUnderstanding.js";

const INTENT_RULES = {
  admission: {
    keywords: [
      "admission", "apply", "eligibility", "seat", "cutoff", "intake", "enrollment",
      "प्रवेश", "प्रवेशा", "admissions"
    ],
    urlHints: ["admission", "courses", "merit", "apply", "eligibility", "scholarship"],
    contentHints: ["admission", "eligibility", "application", "merit", "enroll", "प्रवेश"]
  },
  fees: {
    keywords: ["fee", "fees", "tuition", "fess", "scholarship", "freeship", "फी", "शुल्क", "शिष्यवृत्ती"],
    urlHints: ["fee", "fees", "fra", "scholarship", "finance"],
    contentHints: ["fee", "fees", "tuition", "scholarship", "freeship", "शुल्क", "फी"]
  },
  placement: {
    keywords: ["placement", "recruiter", "package", "internship", "tpo", "career", "नियुक्ती"],
    urlHints: ["placement", "recruiter", "tpo", "training", "internship"],
    contentHints: ["placement", "recruiter", "package", "internship", "tpo"]
  },
  exam: {
    keywords: ["exam", "exams", "timetable", "result", "schedule", "calendar", "academic calendar", "semester", "semester start", "syllabus", "project guidelines", "assessment scheme", "marking scheme", "cet", "mht cet", "mht-cet", "mhtcet", "date", "dates", "admit card", "hall ticket", "परीक्षा", "निकाल", "वेळापत्रक"],
    urlHints: ["exam", "calendar", "academic", "result", "notice", "news", "cet", "mht-cet", "mhtcet"],
    contentHints: ["exam", "result", "timetable", "calendar", "assessment", "cet", "mht cet", "परीक्षा", "निकाल"]
  },
  leadership: {
    keywords: ["chairman", "chairperson", "president", "secretary", "governing body", "board", "management", "leadership", "current chairman", "current president"],
    urlHints: ["message_role", "governing", "leadership", "management", "governing-body"],
    contentHints: ["chairman", "president", "secretary", "governing body", "management", "governing body"]
  },
  department: {
    keywords: ["department", "departments", "dept", "branch", "branches", "faculty", "section", "division", "program", "cse", "cs", "computer science", "aiml", "ai ml", "ai/ml", "artificial intelligence", "machine learning"],
    urlHints: ["department", "degree-departments", "branch", "course", "courses", "faculty"],
    contentHints: ["department", "branches", "program", "degree", "faculty", "head of department", "hod", "computer science", "artificial intelligence", "machine learning"]
  },
  principal: {
    keywords: ["principal", "current principal", "principal name", "who is principal", "principal contact", "principal email", "principal phone"],
    urlHints: ["principal", "administration-staff", "administration-team", "message", "administrative-office"],
    contentHints: ["principal", "administration team", "principal email", "dr. dinkar", "ghewade"]
  },
  contact: {
    keywords: ["contact", "phone", "email", "address", "office", "location", "reach"],
    urlHints: ["contact", "about", "principal", "administration"],
    contentHints: ["contact", "phone", "email", "address", "office"]
  },
  notice: {
    keywords: ["notice", "notices", "news", "news and events", "events", "announcement", "update", "latest", "notification", "mandatory disclosure", "online grievance", "committee", "committees", "naac", "feedback", "gallery", "newsletter", "alumni"],
    urlHints: ["news", "notice", "events", "updates", "news-and-event", "news-and-events"],
    contentHints: ["notice", "news", "announcement", "update", "latest", "notification", "events"]
  },
  research: {
    keywords: ["research", "r and d", "rnd", "mou", "memorandum of understanding", "patent", "intellectual property", "innovation", "research policy", "research policies", "ipr"],
    urlHints: ["research", "mou", "patent", "innovation", "ipr"],
    contentHints: ["research", "mou", "patent", "innovation", "intellectual property", "research policy"]
  },
  administration: {
    keywords: ["mandatory disclosure", "aicte disclosure", "public disclosure", "online grievance", "grievance", "anti ragging", "committee", "committees", "naac", "feedback"],
    urlHints: ["disclosure", "grievance", "committee", "naac", "feedback"],
    contentHints: ["mandatory disclosure", "online grievance", "anti ragging", "committee", "naac", "feedback"]
  },
  campus: {
    keywords: ["photo gallery", "video gallery", "gallery", "alumni", "alumni register", "newsletter", "newsletters", "campus life", "events"],
    urlHints: ["gallery", "alumni", "newsletter", "events"],
    contentHints: ["gallery", "alumni", "newsletter", "events"]
  },
  creator: {
    keywords: [
      "who built you",
      "who created you",
      "who made you",
      "who developed you",
      "your creator",
      "your developer",
      "who coded you",
      "who programmed you",
      "built you",
      "created you",
      "made you",
      "developed you"
    ],
    urlHints: [],
    contentHints: []
  },
  smalltalk: {
    keywords: [
      "hi", "hello", "hey", "good morning", "good evening", "how are you", "thanks", "thank you",
      "नमस्ते", "हैलो", "धन्यवाद", "कैसे हो", "कसा आहेस", "नमस्कार", "धन्यवाद"
    ],
    urlHints: [],
    contentHints: []
  }
};

function normalizedWords(text) {
  return normalizeQueryText(text);
}

export function detectIntent(question) {
  const words = normalizedWords(question);
  const joined = words.join(" ");

  if (isCreatorQuestion(question)) {
    return "creator";
  }

  if (isSmallTalk(joined)) {
    return "smalltalk";
  }

  if (/\b(mht[-\s]?cet|cet)\b/.test(String(question || "").toLowerCase())) {
    return "exam";
  }

  if (/\b(current principal|principal name|who is principal|principal of college|principal contact|principal email|principal phone)\b/.test(String(question || "").toLowerCase())) {
    return "principal";
  }

  if (/\b(chairman|chairperson|president|secretary|governing body|leadership|management)\b/.test(String(question || "").toLowerCase())) {
    return "leadership";
  }

  let bestIntent = "general";
  let bestScore = 0;
  const likelyTopics = extractLikelyTopics(question);

  for (const [intent, rule] of Object.entries(INTENT_RULES)) {
    let score = 0;
    for (const keyword of rule.keywords) {
      if (joined.includes(keyword.toLowerCase())) {
        score += 1;
      }
    }

    if (likelyTopics.includes(intent)) {
      score += 2;
    }

    if (score > bestScore) {
      bestIntent = intent;
      bestScore = score;
    }
  }

  return bestScore > 0 ? bestIntent : "general";
}

export function isFacultyQuestion(question) {
  const text = String(question || "").toLowerCase();
  return /(hod|head of department|head of dept|incharge|faculty|faculty member|professor|assistant professor|associate professor)/.test(text);
}

export function isDepartmentQuestion(question) {
  const text = String(question || "").toLowerCase();
  return /(department|dept\.?|branch|branches|cse|cs\b|computer science|aiml|ai\s*ml|ai\/ml|artificial intelligence|machine learning)/.test(text) && !isFacultyQuestion(text);
}

export function buildIntentAwareQuery(query, intent) {
  if (intent === "general") return query;
  const rule = INTENT_RULES[intent];
  const boosterTerms = rule?.keywords?.slice(0, 4).join(" ") || "";
  return `${query} ${boosterTerms}`.trim();
}

function scoreChunkForIntent(chunk, rule) {
  const title = String(chunk.title || "").toLowerCase();
  const url = String(chunk.url || "").toLowerCase();
  const content = String(chunk.content || "").toLowerCase();

  let score = 0;
  if (rule === INTENT_RULES.contact) {
    if (url.includes("contact-us/administrative-office") || title.includes("administrative office")) {
      score += 6;
    }
    if (url.includes("contact") || title.includes("contact")) {
      score += 3;
    }
  }
  for (const hint of rule.urlHints) {
    if (url.includes(hint) || title.includes(hint)) score += 2;
  }
  for (const hint of rule.contentHints) {
    if (content.includes(hint)) score += 1;
  }

  return score;
}

export function filterChunksByIntent(chunks, intent) {
  if (intent === "general" || intent === "smalltalk" || intent === "creator") return chunks;
  const rule = INTENT_RULES[intent];
  if (!rule) return chunks;

  const scored = chunks
    .map((chunk) => ({ chunk, intentScore: scoreChunkForIntent(chunk, rule) }))
    .filter((x) => x.intentScore > 0)
    .sort((a, b) => b.intentScore - a.intentScore)
    .map((x) => x.chunk);

  // Fall back if filter is too restrictive.
  if (scored.length < 6) return chunks;
  return scored;
}

export function isBroadWebsiteQuery(question) {
  const text = String(question || "").toLowerCase();
  return [
    "whole website",
    "all branches",
    "branches and features",
    "all features",
    "entire website",
    "full website",
    "overall",
    "website overview",
    "complete website",
    "all departments",
    "all courses"
  ].some((phrase) => text.includes(phrase));
}

export function intentSummary(intent) {
  if (intent === "department") {
    return "Department information";
  }
  if (intent === "principal") {
    return "Principal information";
  }
  if (intent === "contact") {
    return "Contact information";
  }
  if (intent === "notice") {
    return "Latest notices and updates";
  }
  return intent;
}

function isSmallTalk(joinedText) {
  if (!joinedText) return false;
  const patterns = [
    /\b(hi|hello|hey|thanks|thank you)\b/i,
    /\b(how are you|good morning|good evening)\b/i,
    /(नमस्ते|नमस्कार|धन्यवाद|हैलो|कैसे हो|कसा आहेस)/
  ];

  return patterns.some((p) => p.test(joinedText));
}

function isCreatorQuestion(text) {
  const lower = String(text || "").toLowerCase();
  const patterns = [
    /who\s+(built|created|made|developed|coded|programmed)\s+you/i,
    /your\s+(creator|developer)/i,
    /who\s+is\s+your\s+(creator|developer)/i,
    /built\s+you|created\s+you|made\s+you|developed\s+you/i
  ];

  return patterns.some((pattern) => pattern.test(lower));
}