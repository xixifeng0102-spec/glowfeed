# GlowFeed — Product Spec

## 2) Core Features (MVP → V1)

### MVP (must-have)

1. **Positive News Feed**
   - Aggregates from approved sources (RSS and/or News API)
   - Filters:
     - Exclude Trump-related content (hard drop)
     - Exclude high-politics content (threshold-based)
     - Keep only socially positive content (scoring)
2. **Story Detail**
   - Prefer in-app reading (WebView + optional readability extraction)
   - Always include source link
3. **Emoji-only Comments / Reactions**
   - On each story, users can comment **only with emoji**
4. **Daily Catch-up Recap**
   - "While you were away..." summary since last open
   - Cached for cost control
5. **User Preferences**
   - Topics selection + block keywords
   - "No politics" default ON

### V1 (next)

- **Chat**
  - User asks: "What good things happened today?" "Science wins only."
  - Chat grounded only in curated stories (no open web browsing inside chat)
- Bookmarks, push notifications, light personalization

---

## 3) Non-Goals (explicitly not building now)

- Long text comments
- Political coverage / "balanced debate"
- A social network

---

## 4) User Stories

- As a user, I open the app and immediately get a **calming recap** of positive news since I last visited.
- As a user, I can **swipe up** into the feed and it feels "buttery" with haptics.
- As a user, I never see Trump-related headlines.
- As a user, I can react/comment with emoji only.

---

## 5) Content Pipeline (the heart of GlowFeed)

### 5.1 Sources

- RSS feeds + optional News API
- Store raw: title, snippet, url, source, publish_time, image_url

### 5.2 Filtering & Scoring (multi-stage)

**Stage A — Hard block (Trump / Orange)**

- If item is Trump-related → drop.
- Methods (use multiple, not just keywords):
  - Keyword list (e.g., "Trump", "Donald Trump", "MAGA", etc.)
  - Named-entity / classifier signal (LLM or lightweight model)
- Keep this configurable in backend.

**Stage B — Politics intensity**

- Score `politics_intensity` (0–1). Drop above threshold (default: 0.20).

**Stage C — Positivity / Prosocial score**

- Score `positivity_score` (0–1). Keep above threshold (default: 0.70).
- Assign category: community, science, health, animals, education, climate_solutions, kindness, other

**Stage D — Summarization**

- Generate `summary_plain` (2–3 sentences)
- Optionally generate `summary_funny` for recap tone

### 5.3 Caching strategy (cost control)

- Ingest every 10–30 minutes
- Score + summarize once per story
- Recap:
  - Generate once per "since last open" window
  - Cache result (avoid regenerating on every refresh)

---

## 6) Recap Generation Logic

### Inputs

- `last_open_at` (stored locally + synced if logged in)
- user topics preferences + block keywords
- curated story list within window

### Output

- `recap_text`: 3–6 sentences, warm, lightly humorous, never political
- `highlight_story_ids`: 3–6 story IDs referenced

### Prompt template (JSON only)

```
System:
"You are GlowFeed, a comforting positive-news narrator. Avoid politics and Trump-related
content completely. Be witty but never cruel. Output JSON only."

User:
User topics: {{topics}}
Time window: {{last_open_at}} to {{now}}
Stories:
{{story_list_with_id_title_source_summary}}

Return:
{
  "recap_text": "...",
  "highlight_story_ids": ["..."]
}
```

### Recap content rules

- Must not mention Trump or politics
- Must not echo blocked keywords
- End with a gentle uplifting closing line

---

## 7) App Architecture (recommended)

### Frontend (Mobile)

**React Native (Expo)** recommended:

- Smooth gestures + haptics
- One codebase for iOS + Android

Libraries:

- `react-native-gesture-handler` (swipe transition)
- `expo-haptics` (haptics)
- `react-navigation`

### Backend

Node.js (TypeScript) or Python (FastAPI)

Responsibilities:

- ingestion cron/worker
- filtering/scoring/summarization
- user prefs + last_open_at
- emoji comments
- recap endpoint
- chat endpoint (V1)

### DB

- Postgres (recommended)
- Redis optional for caching

---

## 8) Data Model

### `users`

- `id`
- `created_at`
- `auth_provider` (guest/apple/google)
- `last_open_at`
- `topic_preferences` (json)
- `blocked_keywords` (json)
- `settings` (json: thresholds, no_politics_default, etc.)

### `stories`

- `id`, `source`, `title`, `url`, `published_at`, `raw_snippet`, `image_url`
- `category`
- `politics_intensity`
- `positivity_score`
- `trump_related` (bool)
- `summary_plain`
- `summary_funny`
- `content_extracted` (optional)

### `emoji_comments`

- `id`, `story_id`, `user_id`, `emoji`, `created_at`

### `recaps`

- `id`, `user_id`, `from_time`, `to_time`, `recap_text`, `highlight_story_ids`, `created_at`

---

## 9) API Endpoints

### User

- `POST /auth/guest`
- `GET /me`
- `PATCH /me/preferences`
- `POST /me/open` (updates last_open_at)

### Feed

- `GET /feed?topics=&limit=&cursor=`
- `GET /stories/:id`

### Emoji comments

- `GET /stories/:id/emojis`
- `POST /stories/:id/emojis` body `{ "emoji": "👏" }`
  - Validate emoji-only (reject letters/words)

### Recap

- `GET /recap`
  - Uses user last_open_at to compute window
  - Returns recap_text + highlight_story_ids (+ optional mini story cards)

### Chat (V1)

- `POST /chat/session`
- `POST /chat/:session_id/message`
  - Only grounded in curated stories; refuse politics/Trump requests politely

---

## 10) Haptics & Animation Acceptance Criteria

- Recap screen always loads first
- Swipe up transitions smoothly into feed
- Haptic feedback triggers:
  - light on swipe start
  - medium on completion
- "Go to Feed" button exists as fallback
- If recap fails, fallback UI still feels polished

---

## 11) What Claude Code / Codex should generate

Generate:

1. React Native Expo app with screens:
   - Splash → RecapScreen → FeedScreen → StoryDetail → Settings (+ Chat in V1)
2. Backend API + worker/cron for ingestion
3. Postgres migrations + seed sources
4. `.env.example` with placeholders
5. Basic validation, rate limiting, and error handling
6. Clear local dev instructions

Constraints:

- Beginner-friendly code
- No hardcoded API keys
- Strong default filters: **Trump excluded, politics minimized**
- Emoji-only enforcement strict
