# College Website Smart Chatbot (Real-Time Updates)

This project gives you a smart chatbot for your college website that:

- Crawls pages from `https://www.adshindecoe.edu.in/`
- Builds a searchable knowledge index from latest site content
- Answers user questions with citations
- Pushes real-time alerts when site pages are updated
- Supports multilingual answers (English, Hindi, Marathi)
- Remembers previous conversation turns using session memory

## 1) Run Backend

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

The chatbot is designed to work in free local mode by default. It answers from indexed website content without needing GPT.

If you ever want to allow OpenAI later, add `OPENAI_API_KEY` in `.env` and set `FREE_MODE=false`.

## 2) Run Frontend Demo

Open [client/index.html](client/index.html) in browser.

## 3) Floating Widget Integration (for real website)

Add this near the end of your website HTML before `</body>`:

```html
<script>
	window.COLLEGE_BOT_CONFIG = {
		apiBaseUrl: "https://your-server-domain.com",
		title: "ADSCOE AI Desk",
		greeting: "Hello! Ask me about admissions, notices, courses, fees, and placements."
	};
</script>
<script src="https://your-server-domain.com/widget.js"></script>
```

For local demo, `client/widget.js` is loaded by `client/index.html`.
On production, host `widget.js` from your backend/static host and update `apiBaseUrl`.

## API Endpoints

- `GET /health` : status and last crawl
- `POST /api/reindex` : force refresh content index
- `POST /api/chat` : ask question (`{ "question": "...", "sessionId": "optional" }`)
- `GET /api/updates` : server-sent events for update notifications
- `GET /api/admin/analytics?limit=10` : admin stats for chatbot usage

### Chat Response Fields

- `answer`: assistant response
- `citations`: website source links
- `sessionId`: memory thread id (reuse this for context continuity)
- `language`: detected output language (`en`, `hi`, `mr`)
- `intent`: detected intent (`admission`, `fees`, `placement`, `exam`, `general`)

### Intent Routing

The backend auto-detects intent and narrows retrieval scope for:

- `admission`
- `fees`
- `placement`
- `exam`

This reduces noisy answers and prioritizes relevant pages.

### Admin Analytics Output

`GET /api/admin/analytics` returns:

- overall: total chats, answered, unanswered
- topIntents: most frequent detected intents
- languageUsage: usage split across `en/hi/mr`
- topQuestions: repeated user questions
- unansweredQuestions: recent unresolved queries for improvement

## Make It More Intelligent

- Increase `MAX_PAGES` in `.env`
- Add embeddings + vector DB (Pinecone/Qdrant) for semantic retrieval
- Fine-tune prompt for admission/exam/notice policy answering
- Add conversation memory and multilingual support

## Free Mode

- Leave `FREE_MODE=true` in `.env` to keep the chatbot fully local and free
- You do not need an OpenAI key for normal operation
- The assistant will still crawl the site, search the branches, and answer from indexed content

## Optional Next Upgrade (Highly Recommended)

- Add semantic embeddings and hybrid search (BM25 + vector retrieval)
- Add FAQ intent routing (admissions, fee, exam, placement, contact)
- Add Hindi/Marathi support with language detection
- Add admin dashboard to see unanswered user queries

## New Environment Settings

- `MAX_HISTORY_MESSAGES=12` to control how many recent messages are retained per session
- `ADMIN_API_KEY=` optional secret for `/api/admin/analytics` via `x-admin-key` header
