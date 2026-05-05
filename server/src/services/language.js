const marathiHints = [
  "काय", "आहे", "आहेत", "मध्ये", "महाविद्यालय", "प्रवेश", "फी", "कृपया", "माहिती", "असते", "कोणते"
];

const hindiHints = [
  "क्या", "है", "हैं", "में", "कॉलेज", "प्रवेश", "फीस", "कृपया", "जानकारी", "बताइए", "कौन"
];

function hasDevanagari(text) {
  return /[\u0900-\u097F]/.test(text);
}

function scoreByHints(text, hints) {
  let score = 0;
  for (const hint of hints) {
    if (text.includes(hint)) score += 1;
  }
  return score;
}

export function detectLanguage(input) {
  const text = String(input || "").trim().toLowerCase();
  if (!text) return "en";

  if (!hasDevanagari(text)) {
    return "en";
  }

  const mrScore = scoreByHints(text, marathiHints);
  const hiScore = scoreByHints(text, hindiHints);

  if (mrScore > hiScore) return "mr";
  if (hiScore > mrScore) return "hi";

  // Ambiguous Devanagari defaults to Hindi for broader comprehensibility.
  return "hi";
}

export function languageLabel(code) {
  if (code === "mr") return "Marathi";
  if (code === "hi") return "Hindi";
  return "English";
}

export function localizedText(language, key) {
  const dictionary = {
    en: {
      notFound:
        "I could not find that on the college website yet. Please check the official notice board page or ask a more specific question.",
      fallbackIntro: "I am running in free local mode using the indexed website pages. Based on the latest indexed pages, here are relevant details:",
      sources: "Sources",
      smallTalk:
        "Hello. I am your college website assistant. You can ask me about admissions, fees, placement, exams, notices, scholarships, or departments."
      ,
      creatorInfo:
        "I was built by Varadraj, who also goes by Spidy."
    },
    hi: {
      notFound:
        "मुझे अभी कॉलेज वेबसाइट पर यह जानकारी नहीं मिली। कृपया आधिकारिक नोटिस बोर्ड पेज देखें या अधिक विशिष्ट प्रश्न पूछें।",
      fallbackIntro: "मैं अभी free local mode में चल रहा हूं और indexed website pages का उपयोग कर रहा हूं। नवीनतम इंडेक्स की गई वेबसाइट जानकारी के आधार पर यह विवरण मिला है:",
      sources: "स्रोत",
      smallTalk:
        "नमस्ते। मैं आपके कॉलेज वेबसाइट का सहायक हूं। आप मुझसे प्रवेश, फीस, प्लेसमेंट, परीक्षा, नोटिस, छात्रवृत्ति या विभागों के बारे में पूछ सकते हैं।"
      ,
      creatorInfo:
        "मुझे Varadraj ने बनाया है, जिन्हें Spidy भी कहा जाता है।"
    },
    mr: {
      notFound:
        "ही माहिती मला अजून कॉलेज वेबसाइटवर मिळाली नाही. कृपया अधिकृत नोटीस बोर्ड पेज तपासा किंवा अधिक विशिष्ट प्रश्न विचारा.",
      fallbackIntro: "मी सध्या free local mode मध्ये चालू आहे आणि indexed website pages वापरत आहे. वेबसाइटवरील नवीनतम अनुक्रमित माहितीनुसार खालील तपशील मिळाले:",
      sources: "स्त्रोत",
      smallTalk:
        "नमस्कार. मी तुमच्या कॉलेज वेबसाइटसाठी सहाय्यक आहे. तुम्ही मला प्रवेश, फी, प्लेसमेंट, परीक्षा, नोटिस, शिष्यवृत्ती किंवा विभागांबद्दल विचारू शकता."
      ,
      creatorInfo:
        "मला Varadraj यांनी तयार केले आहे, त्यांना Spidy असेही म्हणतात."
    }
  };

  return dictionary[language]?.[key] || dictionary.en[key] || "";
}