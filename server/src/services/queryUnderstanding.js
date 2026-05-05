const TYPO_FIXES = new Map([
  // Common misspellings
  ["admision", "admission"],
  ["admisson", "admission"],
  ["admisssion", "admission"],
  ["admition", "admission"],
  ["placment", "placement"],
  ["placment", "placement"],
  ["placmnt", "placement"],
  ["recruters", "recruiters"],
  ["recruiter", "recruitment"],
  ["scholership", "scholarship"],
  ["scholorship", "scholarship"],
  ["schelarship", "scholarship"],
  ["feess", "fees"],
  ["fess", "fees"],
  ["fee's", "fees"],
  ["exm", "exam"],
  ["exam's", "exam"],
  ["exams'", "exams"],
  ["reslt", "result"],
  ["resullt", "result"],
  ["result's", "results"],
  ["tme", "time"],
  ["timtable", "timetable"],
  ["timetabel", "timetable"],
  ["time table", "timetable"],
  ["cources", "courses"],
  ["course's", "courses"],
  ["crse", "course"],
  ["dept", "department"],
  ["deptartment", "department"],
  ["departement", "department"],
  ["univercity", "university"],
  ["college", "college"],
  ["callege", "college"],
  ["recuitment", "recruitment"],
  ["packge", "package"],
  ["intrenship", "internship"],
  ["internship's", "internships"],
  ["notice", "notice"],
  ["notce", "notice"],
  ["notcie", "notice"],
  ["ntoice", "notice"],
  ["contact", "contact"],
  ["contct", "contact"],
  ["phone no", "contact"],
  ["phoneno", "contact"],
  ["elligibility", "eligibility"],
  ["eligiblity", "eligibility"],
  ["eliibility", "eligibility"],
  ["cutoff", "cutoff"],
  ["cutt off", "cutoff"],
  ["merit list", "merit"],
  ["meritlist", "merit"],
  ["result date", "result"],
  ["decleartion", "declaration"],
  ["decleration", "declaration"],
  ["enrollment", "admission"],
  ["enrolment", "admission"],
  ["quistion", "question"],
  ["quesiton", "question"],
  ["questoin", "question"],
  ["pllacement", "placement"], // Common doubled letter typo
  ["admmission", "admission"],
  ["fees payment", "fees"],
  ["feeee", "fees"],
  ["call", "contact"],
  ["number", "contact"],
  ["help", "support"]
]);

const SYNONYMS = {
  admission: [
    "admission", "apply", "apply now", "eligibility", "intake", "seat", "enrollment", "enrolment",
    "eligibility criteria", "merit list", "meritlist", "cutoff", "cut off", "dte code", "application",
    "प्रवेश", "आवेदन", "पात्रता", "प्रवेशमांडणी", "मेरिट", "मेरिटलिस्ट", "कट ऑफ", "मेरिट लिस्ट"
  ],
  fees: [
    "fees", "fee", "tuition", "payment", "financial", "scholarship", "freeship", "cost", "amount",
    "fra fee structure", "fee structure", "fees structure", "2025-26", "academic year fees",
    "फी", "शुल्क", "रक्कम", "पेमेंट", "शिष्यवृत्ती", "वृत्ती", "फी पेमेंट", "खर्च", "खर्चु"
  ],
  placement: [
    "placement", "placements", "recruiter", "recruiters", "recruitment", "package", "internship", 
    "placement statistics", "our recruiters", "top recruiters", "training and placement", "tpo",
    "career", "training", "placement cell", "job", "employment", "नियुक्ती", "नोकरी", "जॉब सेल",
    "इंटर्नशिप", "प्रशिक्षण", "कॅरियर", "पॅकेज", "भारती"
  ],
  exam: [
    "exam", "exams", "examination", "test", "timetable", "result", "results", "syllabus", 
    "schedule", "calendar", "academic calendar", "semester start", "semester", "semester date",
    "project guidelines", "ug project", "assessment scheme", "marking scheme",
    "परीक्षा", "निकाल", "टाइमटेबल", "वेळापत्रक", "वेळ सारणी",
    "परिणाम", "निकाली", "घोषणा", "घोषित"
  ],
  notice: [
    "notice", "notices", "news", "announcement", "update", "latest", "notification", "सूचना",
    "mandatory disclosure", "online grievance", "committee", "committees", "naac", "feedback",
    "gallery", "photo gallery", "video gallery", "newsletter", "newsletters", "alumni",
    "news and events", "events", "news event", "news updates",
    "घोषणा", "घोषित", "अधिसूचना", "बातमी", "बातम्या", "नोटिस", "नोटिसेस", "ताजा", "आधुनिक"
  ],
  department: [
    "department", "departments", "branch", "branches", "faculty", "section", "division", 
    "program", "programmes", "dept", "dept.", "hod", "head of department", "head of dept", "incharge",
    "cse", "cs", "computer science", "computer science engineering", "cse dept", "cse department",
    "ai ml", "aiml", "ai/ml", "artificial intelligence", "machine learning",
    "ai and ml", "artificial intelligence and machine learning",
    "विभाग", "खाते", "शाखा", "कार्यक्रम", "शिक्षा", "संकाय"
  ],
  course: [
    "course", "courses", "program", "programs", "degree", "bachelor", "masters", "diploma",
    "कोर्स", "अभ्यास क्रम", "पाठ्यक्रम", "शिक्षा", "डिग्री", "पदवी", "डिप्लोमा"
  ],
  contact: [
    "contact", "phone", "email", "address", "location", "principal", "office", "call",
    "number", "reach", "contact us", "administrative office", "contact details",
    "संपर्क", "फोन", "नंबर", "पत्ता", "ठिकाण", "कार्यालय", "प्रधान"
  ],
  scholarship: [
    "scholarship", "freeship", "financial aid", "fee waiver", "वृत्ती", "शिष्यवृत्ती",
    "mahadbt", "minority scholarship", "vidya lakshmi", "education loan",
    "application process", "how to apply scholarship",
    "आर्थिक मदत", "आर्थिक सहायता", "शुल्क माफी"
  ],
  links: [
    "important links", "useful links", "student useful links", "links"
  ],
  research: [
    "research", "r&d", "rnd", "mou", "memorandum of understanding", "patent", "intellectual property",
    "innovation", "research policy", "research policies", "ipr"
  ],
  administration: [
    "mandatory disclosure", "aicte disclosure", "public disclosure", "online grievance", "grievance",
    "anti ragging", "committee", "committees", "naac", "aicte student feedback", "feedback"
  ],
  campus: [
    "photo gallery", "video gallery", "gallery", "alumni", "alumni register", "newsletter", "newsletters",
    "newsletter", "campus life", "events"
  ],
  careers: [
    "career", "careers", "job", "jobs", "vacancy", "recruitment", "openings"
  ],
  mocktest: [
    "mock test", "mocktest", "test", "practice test"
  ],
  iqac: [
    "iqac", "internal quality assurance cell", "quality assurance", "quality cell"
  ],
  naac: [
    "naac", "cycle", "aqar", "ssr", "accreditation"
  ],
  nirf: [
    "nirf", "ranking", "rankings"
  ],
  result: [
    "result", "results", "score", "marks", "grade", "performance", "निकाल", "गुण", "मार्क्स",
    "अंक", "यश", "कामगिरी", "निकाली", "परिणाम", "परिणामी"
  ],
  timetable: [
    "timetable", "schedule", "time table", "timing", "class timing", "वेळापत्रक", "वेळ सारणी",
    "वेळ तालिका", "वेळसारणी", "वर्गाची वेळ"
  ],
  eligibility: [
    "eligibility", "eligible", "requirement", "qualification", "पात्रता", "योग्यता",
    "आवश्यकता", "शर्त", "मापदंड", "अपेक्षा"
  ]
};

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "am", "was", "were", "be", "been", "can", "could", "would", "should",
  "please", "kindly", "tell", "tellme", "me", "about", "for", "of", "to", "my", "our", "your", "what",
  "which", "how", "when", "where", "who", "why", "and", "or", "in", "on", "at", "with", "this", "that",
  "hai", "kya", "kase", "kaise", "mala", "malaa", "please", "sanga", "sang", "give", "show", "need",
  "info", "information", "detail", "details", "about", "tell", "tellme"
]);

const KNOWN_WORDS = new Set([
  ...Object.keys(SYNONYMS),
  ...Object.values(SYNONYMS).flat(),
  ...TYPO_FIXES.keys(),
  ...TYPO_FIXES.values()
]);

function stripAccents(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Levenshtein distance for fuzzy matching
function levenshteinDistance(str1, str2) {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix = Array(len2 + 1)
    .fill(null)
    .map(() => Array(len1 + 1).fill(0));

  for (let i = 0; i <= len1; i++) matrix[0][i] = i;
  for (let i = 0; i <= len2; i++) matrix[i][0] = i;

  for (let i = 1; i <= len2; i++) {
    for (let j = 1; j <= len1; j++) {
      const cost = str1[j - 1] === str2[i - 1] ? 0 : 1;
      matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
    }
  }

  return matrix[len2][len1];
}

// Fuzzy match typo fixes for tokens not in TYPO_FIXES map
function fuzzyFixTypo(token) {
  if (TYPO_FIXES.has(token)) return TYPO_FIXES.get(token);

  if (KNOWN_WORDS.has(token)) return token;

  if (token.length <= 4) return token;

  let bestMatch = token;
  let bestDistance = Infinity;

  // Check against all known typo sources
  for (const correctWord of TYPO_FIXES.values()) {
    const distance = levenshteinDistance(token, correctWord);
    if (distance < bestDistance && distance <= 2 && token.length >= 4) {
      bestDistance = distance;
      bestMatch = correctWord;
    }
  }

  // Also check against all synonym keys
  if (bestDistance > 1.5) {
    for (const concept of Object.keys(SYNONYMS)) {
      const distance = levenshteinDistance(token, concept);
      if (distance < bestDistance && distance <= 1 && token.length >= 4) {
        bestDistance = distance;
        bestMatch = concept;
      }
    }
  }

  return bestMatch;
}

export function normalizeQueryText(query) {
  const text = stripAccents(query).toLowerCase();
  const rawTokens = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const tokens = [];

  for (const token of rawTokens) {
    // Try exact match first, then fuzzy matching
    const fixed = fuzzyFixTypo(token);
    if (fixed.length < 2) continue;
    if (STOP_WORDS.has(fixed)) continue;
    tokens.push(fixed);
  }

  return tokens;
}

export function expandQueryTokens(query) {
  const tokens = normalizeQueryText(query);
  const expanded = new Set(tokens);

  for (const token of tokens) {
    for (const [concept, words] of Object.entries(SYNONYMS)) {
      if (words.some((word) => token === word || token.includes(word) || word.includes(token))) {
        expanded.add(concept);
        for (const synonym of words) expanded.add(synonym);
      }
    }
  }

  return [...expanded];
}

export function buildExpandedQuery(query) {
  return expandQueryTokens(query).join(" ").trim();
}

export function extractLikelyTopics(query) {
  const expanded = expandQueryTokens(query);
  const hits = [];

  for (const [topic, synonyms] of Object.entries(SYNONYMS)) {
    if (expanded.some((token) => synonyms.some((synonym) => token.includes(synonym) || synonym.includes(token)))) {
      hits.push(topic);
    }
  }

  return hits;
}