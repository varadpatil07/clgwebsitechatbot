import OpenAI from "openai";
import { languageLabel, localizedText } from "./language.js";
import { normalizeQueryText } from "./queryUnderstanding.js";
import { generateSemanticAnswer, rankAnswers } from "./semanticEngine.js";

function isTruthyEnv(value) {
  return ["1", "true", "yes", "on"].includes(String(value || "").trim().toLowerCase());
}

const freeMode = isTruthyEnv(process.env.FREE_MODE) || isTruthyEnv(process.env.DISABLE_OPENAI);
const openai = !freeMode && process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

function buildContext(snippets) {
  return snippets
    .map((s, i) => `Source ${i + 1}: ${s.title}\nURL: ${s.url}\n${s.content}`)
    .join("\n\n");
}

function buildHistory(history) {
  return history
    .slice(-8)
    .map((item) => ({ role: item.role === "assistant" ? "assistant" : "user", content: item.content }));
}

function answerFromSnippetTitles(snippets, language) {
  const uniqueSnippets = [];
  const seen = new Set();

  for (const snippet of snippets) {
    const key = `${snippet.title || ""}::${snippet.url || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueSnippets.push(snippet);
    if (uniqueSnippets.length >= 5) break;
  }

  if (!uniqueSnippets.length) return localizedText(language, "notFound");

  return uniqueSnippets
    .map((snippet) => `- ${snippet.title || "Department page"}\n  ${snippet.url || ""}`)
    .join("\n");
}

// Extract clean sentences/fragments with intelligent scoring
function extractSentenceFragments(snippets, question) {
  const terms = normalizeQueryText(question);
  const fragments = [];
  
  for (const snippet of snippets.slice(0, 6)) {
    const content = String(snippet.content || "").trim();
    if (!content || looksNoisy(content.toLowerCase())) continue;
    
    // Split by sentence endings, being careful to keep complete sentences
    let sentences = [];
    const parts = content.split(/(?<=[.!?।])\s+/);
    for (let i = 0; i < parts.length; i++) {
      let sentence = parts[i].trim();
      // Combine with next part if sentence is too short
      while ((sentence.length < 20 || !/[.!?।]$/.test(sentence)) && i + 1 < parts.length) {
        i++;
        sentence += ' ' + parts[i].trim();
      }
      sentences.push(sentence);
    }
    
    for (const sentence of sentences) {
      // Filter incomplete/artifact sentences
      if (sentence.length < 15 || sentence.length > 350) continue;
      if (looksNoisy(sentence.toLowerCase())) continue;
      if (!/[a-z]{3,}/i.test(sentence)) continue;
      
      // Remove sentences that end with single letters (artifacts like "Placement Activities a.")
      if (/ [a-z][\.]$/.test(sentence)) continue;
      
      // Skip if it's just a list item artifact
      if (/^[0-9a-z]+\.\s+[A-Z][a-z]+\s*[a-z]\s*\.?$/.test(sentence)) continue;
      
      const lower = sentence.toLowerCase();
      let score = 0;
      let termHits = 0;
      
      // Score based on term matches
      for (const term of terms) {
        const count = (lower.match(new RegExp('\\b' + term + '\\b', 'gi')) || []).length;
        if (count > 0) {
          score += count * 3;
          termHits++;
        }
      }
      
      // Boost score for informational patterns
      if (/^[A-Z]/.test(sentence)) score += 2;
      if (sentence.length > 60 && sentence.length < 250) score += 2;
      if (/\d{1,4}/.test(sentence)) score += 2;
      if (/[,;:]/.test(sentence)) score += 1;
      
      // Penalty for remaining noise
      if (sentence.includes('://') || sentence.includes('\\') ||
          sentence.split('"').length > 3) {
        score -= 50;
      }
      
      if (score > 0 && termHits > 0) {
        fragments.push({ 
          text: sentence, 
          score, 
          source: snippet.title,
          url: snippet.url 
        });
      }
    }
  }
  
  return fragments.sort((a, b) => b.score - a.score);
}
function intelligentSummarize(fragments, question, language) {
  if (!fragments.length) return null;
  
  // Get top fragments
  const topFragments = fragments.slice(0, 8);
  
  // Remove duplicates/very similar content
  const unique = [];
  const seen = new Set();
  
  for (const frag of topFragments) {
    // Clean artifact prefixes (b., a., 1., 2., 3., etc.)
    let text = frag.text.trim().replace(/^[a-z0-9]+\.\s+/i, "").trim();
    
    const key = text.substring(0, 50).toLowerCase();
    if (!seen.has(key) && text.length > 20) {
      // Only add period if it doesn't already end with punctuation
      if (!/[.!?।:]$/.test(text)) {
        text += '.';
      }
      unique.push(text);
      seen.add(key);
    }
  }
  
  if (!unique.length) return null;
  
  // Build answer with proper structure
  const bulletPoints = unique
    .slice(0, 6)
    .map(text => `• ${text}`)
    .join("\n\n");
  
  return bulletPoints;
}

// Detect question type for better answer strategy
function detectQuestionType(question) {
  const q = question.toLowerCase();
  
  if (/how|process|procedure|steps|apply/.test(q)) return "procedural";
  if (/when|date|time|duration/.test(q)) return "temporal";
  if (/cost|fee|price|amount/.test(q)) return "cost";
  if (/current principal|principal name|who is principal|principal of college|principal contact|principal email|principal phone/.test(q)) return "principal";
  if (/contact|contacts|phone|email|address|location|office/.test(q)) return "contact";
  if (/syllabus|curriculum|credit structure|course structure/.test(q)) return "syllabus";
  if (/chairman|chairperson|president|secretary|governing body|leadership|management/.test(q)) return "leadership";
  if (/news and events|news|events|latest updates|update|notification/.test(q)) return "notice";
  if (/notice|notices|news|announcement|update|notification/.test(q)) return "notice";
  if (/scholarship|freeship|fee waiver|financial aid/.test(q)) return "scholarship";
  if (/hod|head of department|head of dept|incharge|faculty|faculty member|professor|assistant professor|associate professor/.test(q)) return "faculty";
  if (/research|r and d|rnd|mou|patent|intellectual property|innovation|research policy|ipr/.test(q)) return "research";
  if (/mandatory disclosure|online grievance|grievance|anti ragging|committee|committees|naac|feedback/.test(q)) return "administration";
  if (/iqac|quality assurance|quality cell/.test(q)) return "administration";
  if (/naac|aqar|ssr|accreditation/.test(q)) return "administration";
  if (/nirf|ranking|rankings/.test(q)) return "administration";
  if (/gallery|photo gallery|video gallery|alumni|newsletter|newsletters|campus life|events/.test(q)) return "campus";
  if (/important links|useful links|student useful links/.test(q)) return "campus";
  if (/career|careers|job|jobs|vacancy|recruitment|openings/.test(q)) return "campus";
  if (/mock test|mocktest|practice test/.test(q)) return "campus";
  if (/what|who|where|which/i.test(q)) return "factual";
  if (/department|dept\.?|branch|course|program|cse|cs\b|computer science|aiml|ai\s*ml|ai\/ml|artificial intelligence|machine learning/.test(q)) return "listing";
  
  return "general";
}

function isBroadWebsiteQuestion(question) {
  const text = String(question || "").toLowerCase();
  return [
    "about the website",
    "about this website",
    "website coverage",
    "site overview",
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

function buildWebsiteOverview(snippets) {
  const uniqueTitles = [];
  const seen = new Set();

  for (const snippet of snippets) {
    const title = String(snippet.title || "").trim();
    if (!title) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueTitles.push(title);
    if (uniqueTitles.length >= 6) break;
  }

  if (!uniqueTitles.length) return null;

  return [
    "I reviewed the broader college website and found pages covering departments, admissions, placements, notices, contact details, and academic information.",
    "",
    "Most relevant pages:",
    "",
    ...uniqueTitles.map((title) => `• ${title}`),
    "",
    "If you want, I can narrow this down by branch, department, or feature."
  ].join("\n");
}

function buildBranchSummary(snippets, question) {
  const text = String(question || "").toLowerCase();
  if (!/(cse|cs\b|computer science|aiml|ai\s*ml|ai\/ml|artificial intelligence|machine learning)/.test(text)) {
    return null;
  }

  const contentBlob = snippets
    .map((snippet) => `${snippet.title || ""} ${snippet.content || ""}`)
    .join(" ")
    .toLowerCase();

  const departmentLines = [];
  const seen = new Set();

  const departmentPatterns = [
    /artificial intelligence and machine learning/i,
    /computer science and engineering/i,
    /electronics and computer science/i
  ];

  for (const pattern of departmentPatterns) {
    const match = contentBlob.match(pattern);
    if (!match) continue;
    const label = match[0];
    if (seen.has(label)) continue;
    seen.add(label);
    departmentLines.push(`• ${label}`);
  }

  const intakeLines = [];
  for (const snippet of snippets) {
    const snippetText = `${snippet.title || ""} ${snippet.content || ""}`;
    const isCourseOrDepartmentPage = /courses-offered|degree-departments|computer-science-and-engineering|electronics-and-computer-science/.test(String(snippet.url || "").toLowerCase()) || /courses offered|degree/i.test(String(snippet.title || "").toLowerCase());
    if (!isCourseOrDepartmentPage) continue;

    const aimlMatch = snippetText.match(/Artificial Intelligence and Machine Learning\s*(\d+)/i);
    if (aimlMatch) intakeLines.push(`AI/ML intake: ${aimlMatch[1]}`);

    const cseMatch = snippetText.match(/Computer Science and Engineering\s*(\d+)/i);
    if (cseMatch) intakeLines.push(`CSE intake: ${cseMatch[1]}`);

    const ecsMatch = snippetText.match(/Electronics and Computer Science\s*(\d+)/i);
    if (ecsMatch) intakeLines.push(`Electronics and Computer Science intake: ${ecsMatch[1]}`);
  }

  const uniqueIntakes = [...new Set(intakeLines)];
  if (!departmentLines.length && !uniqueIntakes.length) return null;

  return [
    "Here’s the branch information I found:",
    "",
    ...departmentLines,
    ...(uniqueIntakes.length ? ["", ...uniqueIntakes] : []),
    "",
    "If you want, I can also show the HOD page, placement details, or the full courses-offered page."
  ].join("\n");
}

function extractDirectFaqFact(question, snippets) {
  const text = String(question || "").toLowerCase();
  const combined = snippets.map((snippet) => `${snippet.title || ""} ${snippet.content || ""}`).join(" \n");
  const principalCandidates = snippets
    .map((snippet) => {
      const sourceText = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
      const looksPrincipalLike = /principal|administration team|administrative office|message\/dr-dinkar-vishnu-ghewade|administration-staff\/dr-dinkar-v-ghewade/.test(sourceText);
      const looksWrongSection = /head of department|\bhod\b|committee|committees|feedback|naac|gallery|alumni|research overview/.test(sourceText);
      const isDedicatedPrincipalPage = /message\/dr-dinkar-vishnu-ghewade|administration-staff\/dr-dinkar-v-ghewade/.test(sourceText);

      return {
        snippet,
        score: (isDedicatedPrincipalPage ? 4 : 0) + (looksPrincipalLike ? 2 : 0) - (looksWrongSection ? 4 : 0)
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.snippet);
  const principalBlob = principalCandidates
    .map((snippet) => `${snippet.title || ""} ${snippet.content || ""}`)
    .join(" \n");
  const contactCandidates = snippets
    .map((snippet) => {
      const sourceText = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
      const looksContactLike = /contact|contacts|office|principal|address|phone|email|administration office|college office/.test(sourceText);
      const hasExplicitContactInfo = /contact details|principal@|@adshindecoe\.edu\.in|@dadscoe\.edu\.in|\b(?:\+91\s*)?\d{10}\b|guddai|bhadgaon|gadhinglaj/.test(sourceText);
      const looksWrongSection = /head of department|\bhod\b|committee|committees|feedback|naac|gallery|alumni|research overview/.test(sourceText);
      const isDedicatedContactPage = /contact-us\/administrative-office|\badministrative office\b/.test(sourceText);

      return {
        snippet,
        score: (hasExplicitContactInfo ? 10 : 0) + (isDedicatedContactPage ? 4 : 0) + (looksContactLike ? 2 : 0) - (looksWrongSection ? 4 : 0)
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.snippet);
  const contactBlob = contactCandidates
    .map((snippet) => `${snippet.title || ""} ${snippet.content || ""}`)
    .join(" \n");

  if (/dte code|college dte code|what is the dte code/.test(text)) {
    const match = combined.match(/DTE Code\s*:\s*(\d+)/i);
    if (match) {
      return `The college DTE Code is ${match[1]}.`;
    }
  }

  if (/current principal|principal name|who is principal|principal of college|principal contact|principal email|principal phone/.test(text)) {
    const sourceForPrincipal = principalBlob || contactBlob || combined;
    const nameMatch = sourceForPrincipal.match(/Dr\.\s+Dinkar(?:\s+V\.)?\s+Ghewade/i)
      || sourceForPrincipal.match(/Dr\.\s+Dinkar\s+Vishnu\s+Ghewade/i)
      || sourceForPrincipal.match(/Dr\.\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\s+Ghewade/i);
    const principalEmailMatch = sourceForPrincipal.match(/[\w.+-]+@adshindecoe\.edu\.in/i);
    const principalPhoneMatch = sourceForPrincipal.match(/(?:\+91\s*)?8380049000/i);
    const principalAddressMatch = sourceForPrincipal.match(/Guddai[^\n]{0,120}|Bhadgaon[^\n]{0,120}|Gadhinglaj[^\n]{0,120}/i);

    if (nameMatch) {
      const lines = [`Current Principal: ${nameMatch[0]}`];
      if (principalEmailMatch) lines.push(`Email: ${principalEmailMatch[0]}`);
      if (principalPhoneMatch) lines.push(`Phone: ${principalPhoneMatch[0].replace(/\s+/g, " ")}`);
      if (principalAddressMatch) lines.push(`Location: ${(principalAddressMatch[0] || "").replace(/\s+/g, " ").trim()}`);
      return lines.join("\n");
    }
  }

  if (/chairman|chairperson|president|secretary|governing body|leadership|management/.test(text)) {
    const leadershipCandidates = snippets
      .map((snippet) => {
        const sourceText = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
        const isLeadershipPage = /message_role\/president|message_role\/secretary|governing body|management/.test(sourceText);
        const isWrongSection = /head of department|\bhod\b|faculty|department|gallery|alumni|feedback/.test(sourceText);
        if (!isLeadershipPage || isWrongSection) return null;

        let score = 0;
        if (/chairman/.test(sourceText)) score += 5;
        if (/president/.test(sourceText)) score += 4;
        if (/secretary/.test(sourceText)) score += 4;
        if (/governing body/.test(sourceText)) score += 4;
        return { snippet, score };
      })
      .filter(Boolean)
      .sort((left, right) => right.score - left.score)
      .map((entry) => entry.snippet);

    if (leadershipCandidates.length > 0) {
      const references = leadershipCandidates
        .map((snippet) => ({ title: snippet.title, url: snippet.url }))
        .filter((item, index, arr) => arr.findIndex((other) => other.title === item.title && other.url === item.url) === index)
        .slice(0, 4);
      if (references.length > 0) {
        return `I found these leadership pages:\n\n${references.map((item) => `• ${item.title}${item.url ? `\n  ${item.url}` : ""}`).join("\n\n")}\n\nIf you want the current chairman or governing-body member names, I can look specifically at the governing body page next.`;
      }
    }
  }

  if (/syllabus|curriculum|credit structure|course structure/.test(text)) {
    const syllabusCandidates = snippets
      .map((snippet) => {
        const title = String(snippet.title || "").toLowerCase();
        const url = String(snippet.url || "").toLowerCase();
        const content = String(snippet.content || "").toLowerCase();
        const meta = `${title} ${url}`;
        const explicitSyllabusSource = /(syllabus|curriculum|credit structure|assessment scheme|marking scheme|project guidelines|academic calendar|course_criteria_category|course criteria|degree)/.test(meta);
        const supportingContent = /(syllabus|curriculum|credit structure|assessment scheme|marking scheme|project guidelines|academic calendar)/.test(content);

        if (!explicitSyllabusSource && !supportingContent) {
          return null;
        }

        const score = [
          /credit structure/.test(meta) ? 6 : 0,
          /curriculum/.test(meta) ? 6 : 0,
          /course_criteria_category|course criteria|degree/.test(meta) ? 5 : 0,
          /assessment scheme/.test(meta) ? 4 : 0,
          /marking scheme/.test(meta) ? 4 : 0,
          /academic calendar/.test(meta) ? 3 : 0,
          /syllabus/.test(meta) ? 3 : 0,
          /project guidelines/.test(meta) ? 2 : 0,
          /aqar|iqac|feedback/.test(`${meta} ${content}`) ? -6 : 0,
          /photo gallery|gallery|testimonial|alumni|news and events|home/.test(`${meta} ${content}`) ? -5 : 0,
        ].reduce((sum, value) => sum + value, 0);

        return { snippet, score };
      })
      .filter(Boolean)
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score)
      .map((entry) => entry.snippet);

    const references = syllabusCandidates.length > 0 ? syllabusCandidates : snippets;
    const uniqueReferences = references
      .map((snippet) => ({ title: snippet.title, url: snippet.url }))
      .filter((item, index, arr) => arr.findIndex((other) => other.title === item.title && other.url === item.url) === index)
      .slice(0, 5);

    if (uniqueReferences.length > 0) {
      return `For syllabus and curriculum details, these pages should help:\n\n${uniqueReferences.map((item) => `• ${item.title}${item.url ? `\n  ${item.url}` : ""}`).join("\n\n")}\n\nIf you want, I can also look specifically for semester-wise syllabus, credit structure, or assessment scheme.`;
    }
  }

  if (/contact|phone|email|office|address/.test(text)) {
    const sourceForContact = contactBlob || principalBlob || combined;
    const usesAdminOfficePage = contactCandidates.some((snippet) => {
      const sourceText = `${snippet.title || ""} ${snippet.url || ""}`.toLowerCase();
      return /administrative office|contact-us\/administrative-office/.test(sourceText);
    });
    const phoneMatches = [...sourceForContact.matchAll(/(?:\+91\s*)?\d{10}/g)].map((m) => m[0]);
    const emailMatches = [...sourceForContact.matchAll(/(?:principal|info|office|admin|contact)[\w.+-]*@(adshindecoe\.edu\.in|dadscoe\.edu\.in)/g)].map((m) => m[0]);
    const addressMatch = sourceForContact.match(/Guddai,?\s*Bhadgaon,?\s*Tal\s*[–-]\s*Gadhinglaj,?\s*Dist\s*[–-]\s*Kolhapur(?:State\s*[–-]\s*Maharashtra)?/i)
      || sourceForContact.match(/Bhadgaon,?\s*Tal\s*[–-]\s*Gadhinglaj,?\s*Dist\s*[–-]\s*Kolhapur/i)
      || sourceForContact.match(/Guddai,?\s*Bhadgaon/i);

    const lines = [];
    if (phoneMatches.length) lines.push(`Phone: ${[...new Set(phoneMatches)].slice(0, 2).join(", ")}`);
    if (emailMatches.length) lines.push(`Email: ${[...new Set(emailMatches)].slice(0, 2).join(", ")}`);
    if (addressMatch) {
      const addressText = (addressMatch[1] || addressMatch[0] || "").replace(/\s+/g, " ").trim();
      if (addressText) lines.push(`Address: ${addressText}`);
    }

    if (lines.length) {
      const heading = usesAdminOfficePage ? "Here are the Administrative Office contact details I found:" : "Here are the contact details I found:";
      return `${heading}\n\n${lines.join("\n")}`;
    }
  }

  if (/mht\s*-?cet|\bcet\b/.test(text) && /date|dates|schedule|timetable|calendar/.test(text)) {
    const examCandidates = snippets
      .map((snippet) => {
        const sourceText = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
        const isWrongSection = /fee structure|fees structure|scholarship|alumni|gallery|hod|head of department/.test(sourceText);
        const isExamLike = /exam|examination|calendar|academic calendar|news and events|notice|news|dates|schedule|timetable|mht cet|cet/.test(sourceText);
        if (!isExamLike || isWrongSection) return null;

        let score = 0;
        if (/mht cet|cet/.test(sourceText)) score += 6;
        if (/exam|examination/.test(sourceText)) score += 4;
        if (/academic calendar|calendar/.test(sourceText)) score += 3;
        if (/news and events|notice|news/.test(sourceText)) score += 2;
        return { snippet, score };
      })
      .filter(Boolean)
      .sort((left, right) => right.score - left.score)
      .map((entry) => entry.snippet);

    if (examCandidates.length > 0) {
      const references = examCandidates
        .map((snippet) => ({ title: snippet.title, url: snippet.url }))
        .filter((item, index, arr) => arr.findIndex((other) => other.title === item.title && other.url === item.url) === index)
        .slice(0, 4);
      return `For MHT CET and exam dates, these pages should help:\n\n${references.map((item) => `• ${item.title}${item.url ? `\n  ${item.url}` : ""}`).join("\n\n")}\n\nIf you want, I can also narrow this to the official notice, academic calendar, or news-and-events page.`;
    }
  }

  return null;
}

// Smart fallback response builder with semantic intelligence
async function buildSmartResponse(snippets, question, language, history) {
  try {
    // Try semantic engine first (custom intelligence!)
    const semanticResult = await generateSemanticAnswer(question);
    
    if (semanticResult && semanticResult.sentences.length > 0) {
      // Use semantic engine results
      const rankedSentences = await rankAnswers(question, semanticResult.sentences);
      
      // Build response with semantic understanding
      let intro = "Based on the college website, here's what I found:\n\n";
      
      if (history && history.length > 2) {
        const intros = [
          "Great follow-up! Here's more:\n\n",
          "Building on that, I found:\n\n",
          "Relevant details:\n\n"
        ];
        intro = intros[Math.floor(Math.random() * intros.length)];
      }
      
      const answer = rankedSentences
        .slice(0, 5)
        .map(s => `• ${s.sentence}`)
        .join("\n\n");
      
      return intro + answer;
    }
  } catch (err) {
    // Semantic engine failed, fall back to extraction method
  }
  
  // Fallback to extraction-based method if semantic fails
  const questionType = detectQuestionType(question);
  const fragments = extractSentenceFragments(snippets, question);
  const isFollowUp = history && history.length > 2;
  const synthesis = intelligentSummarize(fragments, question, language);
  
  if (synthesis) {
    let intro = "Based on the college website, here's what I found:\n\n";
    
    if (isFollowUp) {
      const intros = [
        "Great follow-up! Here's the information:\n\n",
        "I found related details:\n\n",
        "Based on your question, here's what the website says:\n\n",
        "Here are the relevant details:\n\n"
      ];
      intro = intros[Math.floor(Math.random() * intros.length)];
    }
    
    return intro + synthesis;
  }
  
  // Fallback to structured listing
  const cleanSnippets = snippets.filter(s => !looksNoisy(String(s.content || "").toLowerCase()));
  const rawRelevantSnippets = snippets.filter((snippet) => {
    const text = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
    return /head of department|hod|faculty|department|dept|branch|cse|cs\b|computer science|aiml|ai\s*ml|ai\/ml|artificial intelligence|machine learning/.test(text);
  });
  const questionIsFaculty = questionType === "faculty";
  const directFact = extractDirectFaqFact(question, snippets);
  if (directFact) {
    return directFact;
  }
  const branchSummary = buildBranchSummary(snippets, question);
  if (branchSummary) {
    return branchSummary;
  }
  const departmentSnippetPool = (rawRelevantSnippets.length > 0 ? rawRelevantSnippets : cleanSnippets).filter((snippet) => {
    const text = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
    const looksLikeDepartmentPage = /department|dept|degree-departments|courses offered|courses-offered|course|branch|cse|cs\b|aiml|ai\s*ml|ai\/ml|artificial intelligence|machine learning/.test(text);
    const looksLikeHodPage = /head of department|\bhod\b|faculty/.test(text);
    if (questionIsFaculty) {
      return looksLikeHodPage || looksLikeDepartmentPage;
    }
    return looksLikeDepartmentPage && !looksLikeHodPage;
  });
  
  if (questionType === "listing" || /department|dept\.?|departments|course|courses|branch|cse|cs\b|computer science|aiml|ai\s*ml|ai\/ml|artificial intelligence|machine learning/i.test(question)) {
    const titles = (departmentSnippetPool.length > 0 ? departmentSnippetPool : (cleanSnippets.length > 0 ? cleanSnippets : rawRelevantSnippets))
      .map(s => `• ${s.title}`)
      .slice(0, 5)
      .join("\n");
    
    if (titles) {
      return `I found these related resources:\n\n${titles}\n\nWould you like more details about any specific area?`;
    }
  }

  if (questionType === "faculty") {
    const references = (departmentSnippetPool.length > 0 ? departmentSnippetPool : (rawRelevantSnippets.length > 0 ? rawRelevantSnippets : snippets))
      .slice(0, 5)
      .map((snippet) => `• ${snippet.title}${snippet.url ? `\n  ${snippet.url}` : ""}`);

    if (references.length > 0) {
      return `I found these department and faculty pages:\n\n${references.join("\n\n")}\n\nIf you want, I can narrow this to the CSE HOD, a specific department head, or a staff profile.`;
    }
  }
  
  // For procedural questions, try to find step-by-step content
  if (questionType === "procedural" && cleanSnippets.length > 0) {
    return `To answer your question, please check these resources:\n\n${cleanSnippets
      .slice(0, 3)
      .map(s => `• ${s.title}`)
      .join("\n")}\n\nThese pages contain the procedures and steps you're looking for.`;
  }

  if (questionType === "contact") {
    const references = (rawRelevantSnippets.length > 0 ? rawRelevantSnippets : snippets)
      .slice(0, 5)
      .map((snippet) => `• ${snippet.title}${snippet.url ? `\n  ${snippet.url}` : ""}`);

    if (references.length > 0) {
      return `For contact details, these pages should help:\n\n${references.join("\n\n")}\n\nIf you want, I can also pull out phone number, email, address, or office contact information.`;
    }
  }

  if (questionType === "notice" || questionType === "scholarship") {
    const references = snippets
      .map((s) => ({ title: String(s.title || "").trim(), url: String(s.url || "").trim() }))
      .filter((s) => s.title)
      .filter((s, index, arr) => arr.findIndex((item) => item.title.toLowerCase() === s.title.toLowerCase()) === index)
      .slice(0, 5);

    if (references.length > 0) {
      return `${questionType === "notice" ? "For notices, these pages should help:" : "For scholarship details, these pages should help:"}\n\n${references
        .map((s) => `• ${s.title}${s.url ? `\n  ${s.url}` : ""}`)
        .join("\n\n")}\n\nIf you want, I can narrow this to a specific notice, scholarship type, or department.`;
    }
  }

  if (questionType === "research" || questionType === "administration" || questionType === "campus") {
    const references = (cleanSnippets.length > 0 ? cleanSnippets : snippets)
      .slice(0, 5)
      .map((snippet) => `• ${snippet.title}${snippet.url ? `\n  ${snippet.url}` : ""}`);

    if (references.length > 0) {
      const sectionLabel = questionType === "research" ? "research and innovation" : questionType === "administration" ? "administration and compliance" : "campus life and alumni";
      return `I found these ${sectionLabel} pages:\n\n${references.join("\n\n")}\n\nIf you want, I can narrow this to a specific page or topic.`;
    }
  }

  if (questionType === "campus" && /important links|useful links|student useful links/.test(String(question || "").toLowerCase())) {
    const references = snippets
      .map((s) => ({ title: String(s.title || "").trim(), url: String(s.url || "").trim() }))
      .filter((s) => s.title)
      .filter((s, index, arr) => arr.findIndex((item) => item.title.toLowerCase() === s.title.toLowerCase()) === index)
      .slice(0, 6);

    if (references.length > 0) {
      return `I found these useful-link pages:\n\n${references.map((s) => `• ${s.title}${s.url ? `\n  ${s.url}` : ""}`).join("\n\n")}\n\nIf you want, I can group them by scholarship, feedback, aptitude, or university links.`;
    }
  }

  if (questionType === "campus" && /career|careers|job|vacancy|recruitment|openings/.test(String(question || "").toLowerCase())) {
    const references = snippets
      .map((s) => ({ title: String(s.title || "").trim(), url: String(s.url || "").trim() }))
      .filter((s) => s.title)
      .filter((s, index, arr) => arr.findIndex((item) => item.title.toLowerCase() === s.title.toLowerCase()) === index)
      .slice(0, 6);

    if (references.length > 0) {
      return `I found these careers and recruiter pages:\n\n${references.map((s) => `• ${s.title}${s.url ? `\n  ${s.url}` : ""}`).join("\n\n")}\n\nIf you want, I can also summarize recruiter names or placement links.`;
    }
  }

  if (questionType === "campus" && /mock test|mocktest|practice test/.test(String(question || "").toLowerCase())) {
    const references = snippets
      .map((s) => ({ title: String(s.title || "").trim(), url: String(s.url || "").trim() }))
      .filter((s) => s.title)
      .filter((s, index, arr) => arr.findIndex((item) => item.title.toLowerCase() === s.title.toLowerCase()) === index)
      .slice(0, 4);

    if (references.length > 0) {
      return `I found these mock test pages:\n\n${references.map((s) => `• ${s.title}${s.url ? `\n  ${s.url}` : ""}`).join("\n\n")}\n\nIf you want, I can also look for aptitude or practice resources.`;
    }
  }
  
  // Broad whole-website questions get a site-wide summary instead of a page list.
  if (isBroadWebsiteQuestion(question)) {
    const overview = buildWebsiteOverview(cleanSnippets.length > 0 ? cleanSnippets : snippets);
    if (overview) return overview;
  }

  // Last resort - provide page references with encouraging message
  if (cleanSnippets.length > 0 || rawRelevantSnippets.length > 0) {
    const sourceList = cleanSnippets.length > 0 ? cleanSnippets : rawRelevantSnippets;
    const responses = [
      `I found some relevant information about that. Please check:\n\n${sourceList.slice(0, 4).map(s => `• ${s.title}`).join("\n")}\n\nLet me know if you need any clarification!`,
      `Here are resources that might help:\n\n${sourceList.slice(0, 3).map(s => `• ${s.title}`).join("\n")}\n\nFeel free to ask if you need more details.`,
      `Based on the website, these should have the information:\n\n${sourceList.slice(0, 4).map(s => `• ${s.title}`).join("\n")}\n\nIs there something specific you'd like to know?`
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }
  
  return "I couldn't find specific information about that. Try asking about admissions, placements, fees, courses, or contact information. I'm here to help!";
}

function looksNoisy(text) {
  const noiseTerms = [
    'original":{"', "breakpoints", "enable_html_content", "display:none", "module-menu-container", "ninja_",
    "tb_", "data_type", "filterable", "sortable", "force_download", "timeformat", "dateformat",
    '"@context"', '"@type"', 'schema.org', 'datePublished', 'dateModified', '"headline"',
    '"description"', '"url"', 'ImageObject', 'WebPage', 'CreativeWork', 'Article',
    'JSON.stringify', 'webpackJsonp', 'module.exports', 'define([', 'require(',
    'window.', 'document.', 'console.', 'addEventListener', 'querySelector'
  ];

  // Check if it looks like JSON
  if (text.includes('":') && text.includes('",') && text.includes('{')) {
    return true;
  }

  // Check if it looks like code/markup
  if ((text.match(/</g) || []).length > 3 || (text.match(/\{/g) || []).length > 3) {
    return true;
  }

  const noiseHits = noiseTerms.filter((term) => text.includes(term)).length;
  const symbolCount = (text.match(/[^\p{L}\p{N}\s]/gu) || []).length;
  const ratio = symbolCount / Math.max(text.length, 1);

  return noiseHits >= 1 || ratio > 0.3;
}

export async function generateAnswer({ question, snippets, language = "en", history = [] }) {
  if (!snippets.length) {
    return {
      answer: localizedText(language, "notFound"),
      citations: []
    };
  }

  const questionType = detectQuestionType(question);
  const citationSource = questionType === "principal"
    ? snippets.filter((snippet) => {
        const text = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
        const looksPrincipalLike = /principal|administration team|administrative office|message\/dr-dinkar-vishnu-ghewade|administration-staff\/dr-dinkar-v-ghewade/.test(text);
        const looksWrongSection = /head of department|\bhod\b|committee|committees|feedback|naac|gallery|alumni|research overview/.test(text);
        return looksPrincipalLike && !looksWrongSection;
      })
    : questionType === "contact"
      ? snippets.filter((snippet) => {
          const text = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
          const looksContactLike = /contact|contacts|office|principal|address|phone|email|administration office|college office/.test(text);
          const looksWrongSection = /head of department|\bhod\b|committee|committees|feedback|naac|gallery|alumni/.test(text);
          return looksContactLike && !looksWrongSection;
        })
    : questionType === "leadership"
      ? snippets.filter((snippet) => {
          const text = `${snippet.title || ""} ${snippet.url || ""} ${snippet.content || ""}`.toLowerCase();
          const looksLeadershipLike = /message_role\/president|message_role\/secretary|governing body|management|chairman|president|secretary/.test(text);
          const looksWrongSection = /head of department|\bhod\b|committee|committees|feedback|naac|gallery|alumni|fees structure/.test(text);
          return looksLeadershipLike && !looksWrongSection;
        })
    : questionType === "exam"
      ? snippets.filter((snippet) => {
          const titleUrl = `${snippet.title || ""} ${snippet.url || ""}`.toLowerCase();
          const looksExamLike = /exam|examination|academic calendar|calendar|notice|news|events|mht cet|cet|timetable|result|schedule|syllabus/.test(titleUrl);
          const looksWrongSection = /fees structure|fee structure|gallery|alumni|hod|head of department|department/.test(titleUrl);
          return looksExamLike && !looksWrongSection;
        })
    : snippets;
  const rawQuestion = String(question || "").toLowerCase();
  const examLikeQuestion = /\b(mht[-\s]?cet|cet|exam|examination|timetable|calendar|syllabus)\b/.test(rawQuestion);
  const leadershipLikeQuestion = /\b(chairman|chairperson|president|secretary|governing body|leadership|management)\b/.test(rawQuestion);

  const filteredCitationSource = examLikeQuestion
    ? citationSource.filter((snippet) => {
        const titleUrl = `${snippet.title || ""} ${snippet.url || ""}`.toLowerCase();
        return /exam|examination|academic calendar|calendar|notice|news|events|mht cet|cet|timetable|result|schedule|syllabus/.test(titleUrl)
          && !/fees structure|fee structure|gallery|alumni|hod|head of department|department/.test(titleUrl);
      })
    : questionType === "principal"
      ? citationSource.filter((snippet) => {
          const titleUrl = `${snippet.title || ""} ${snippet.url || ""}`.toLowerCase();
          return /principal|administration team|administrative office|message\/dr-dinkar-vishnu-ghewade|administration-staff\/dr-dinkar-v-ghewade/.test(titleUrl)
            && !/committee|committees|gallery|alumni|hod|head of department|research overview/.test(titleUrl);
        })
    : leadershipLikeQuestion
      ? citationSource.filter((snippet) => {
          const titleUrl = `${snippet.title || ""} ${snippet.url || ""}`.toLowerCase();
          return /message_role\/president|message_role\/secretary|governing body|management|chairman|president|secretary/.test(titleUrl)
            && !/head of department|\bhod\b|gallery|alumni|fees structure/.test(titleUrl);
        })
      : citationSource;

  const citations = filteredCitationSource
    .map((s) => ({ title: s.title, url: s.url }))
    .filter((citation, index, arr) => arr.findIndex((item) => item.title === citation.title && item.url === citation.url) === index);

  if (!openai) {
    const answer = await buildSmartResponse(snippets, question, language, history);
    return {
      answer,
      citations
    };
  }

  const system =
    "You are a helpful college website assistant. Answer only from provided context. If uncertain, say so and suggest the correct official page. Keep answers specific, practical, and short (2-3 sentences max). Prefer exact facts over generic summaries.";

  const languageInstruction =
    `Reply in ${languageLabel(language)}. Use simple, polite language perfectly suited for college students. ` +
    "Format multi-point answers with bullet points. If context is insufficient, clearly say what is missing and suggest checking the official website pages.";

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
    temperature: 0.1,
    messages: [
      { role: "system", content: system },
      { role: "system", content: languageInstruction },
      ...buildHistory(history),
      {
        role: "user",
        content:
          `Question: ${question}\n\n` +
          `Context:\n${buildContext(snippets)}\n\n` +
          "Return plain text. Mention exact dates, fees, names, course details, or links only if they appear in context. If context is weak, say what is missing and suggest checking official pages. Keep response conversational and helpful."
      }
    ]
  });

  return {
    answer: completion.choices[0]?.message?.content || "No response generated.",
    citations
  };
}
