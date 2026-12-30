# GlowFeed — Agent Teams Prompt

Copy and paste the prompt below into Claude Code to bootstrap the entire project with an agent team.

---

## Pre-flight Checklist

1. Clone the repo: `git clone git@github.com:PlonGuo/glowfeed.git && cd glowfeed`
2. Ensure `local.env` is populated with all keys
3. Run `supabase init && supabase start` and note the output keys
4. Ensure `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` is set (already in `.claude/settings.json`)
5. Run `claude` from the repo root

---

## The Prompt

```
I'm building GlowFeed, a positive-news aggregator mobile app. Read CLAUDE.md for full project context.

Create an agent team with the following 4 teammates to build this app from scratch. Each teammate owns specific files — they must NOT edit files outside their ownership area (see CLAUDE.md "Agent Team File Ownership").

## Team Structure

### Teammate 1: "Frontend Lead"
Role: React Native Expo app setup, screens, navigation, and core UI components.
Responsibilities:
- Initialize Expo project in `frontend/` with TypeScript template
- Set up Expo Router with screen structure: Splash → RecapScreen → FeedScreen → StoryDetailScreen → SettingsScreen → ChatScreen
- Build the Supabase auth client (`frontend/lib/supabase.ts`) with guest/Apple/Google login
- Build the API client (`frontend/lib/api.ts`) to call FastAPI backend endpoints
- Create all screen components with proper layout and styling (black #0B0B0F + orange #FF7A00 theme)
- Build reusable UI components: StoryCard, EmojiPicker (bottom sheet), RecapText (typing effect), ChatBubble, RefreshSpinner
- Implement FlatList with proper virtualization and cursor-based pagination for the feed
- Implement emoji-only comment UI with validation (reject non-emoji input)
- Implement user preferences/settings screen (topic selection, blocked keywords, "no politics" toggle)
- Install all required dependencies: react-native-gesture-handler, react-native-reanimated, expo-haptics, react-navigation, @supabase/supabase-js
Files owned: `frontend/` (except `frontend/motion/` and `frontend/components/gestures/` and `frontend/components/animations/`)

### Teammate 2: "Motion Engineer"
Role: All animations, gestures, haptics, and micro-interactions — making the app feel Robinhood-premium.
Responsibilities:
- Create `frontend/motion/motion.ts` with all spring configs: SNAP_BACK_SPRING, SHEET_SPRING, CARD_PRESS_SPRING, and timing/threshold constants
- Implement the swipe-up gesture (RecapScreen → FeedScreen transition):
  - 1:1 finger tracking with Reanimated 3 + GestureHandler
  - Commit threshold: >= 22% screen height OR velocity >= 1200px/s
  - Snap back with spring if below threshold
  - Parallax effect: recap scales 1.0→0.97 + fades, feed moves slower than finger
- Implement haptics mapping using expo-haptics:
  - Swipe start: impactLight
  - Threshold crossing (once per gesture): selectionChanged
  - Commit: impactMedium
  - Cancel/snap-back: impactLight
  - Card press: impactLight
  - Emoji select: impactLight
  - Emoji post success: impactMedium
  - Invalid input: notificationWarning
  - Pull-to-refresh trigger: selectionChanged
- Implement card press micro-interactions: scale to 0.985 on press-in, spring back to 1.0, orange edge glow on press
- Implement story detail opening transition (shared-element-ish: smooth fade + slight scale)
- Implement emoji pop animation (1.0 → 1.25 → 1.0)
- Implement bottom sheet spring-up for emoji picker
- Implement recap highlight chips stagger animation (40-60ms per chip)
- Implement chat send button press-in scale (0.96)
- Implement typing cursor + text reveal animation for recap and chat streaming
- Rate-limit haptics during drag: max once per 120ms
- All animations must target 60fps — use useAnimatedStyle, withSpring, withTiming from Reanimated 3
Files owned: `frontend/motion/`, `frontend/components/gestures/`, `frontend/components/animations/`

### Teammate 3: "Backend Engineer"
Role: FastAPI application, database models, API endpoints, Supabase integration.
Responsibilities:
- Initialize FastAPI project in `backend/` with proper async setup
- Set up SQLAlchemy 2.0 async models matching the data model:
  - `users`: id, created_at, auth_provider, last_open_at, topic_preferences (JSON), blocked_keywords (JSON), settings (JSON)
  - `stories`: id, source, title, url, published_at, raw_snippet, image_url, category, politics_intensity, positivity_score, trump_related (bool), summary_plain, summary_funny, content_extracted
  - `emoji_comments`: id, story_id, user_id, emoji, created_at
  - `recaps`: id, user_id, from_time, to_time, recap_text, highlight_story_ids, created_at
- Create Alembic migrations + generate corresponding Supabase SQL migrations in `supabase/migrations/`
- Implement all API endpoints:
  - Auth: POST /auth/guest, GET /me, PATCH /me/preferences, POST /me/open
  - Feed: GET /feed?topics=&limit=&cursor= (cursor-based pagination, only stories where trump_related=false AND politics_intensity < threshold AND positivity_score >= threshold)
  - Stories: GET /stories/:id
  - Emoji: GET /stories/:id/emojis, POST /stories/:id/emojis (validate emoji-only, reject text)
  - Recap: GET /recap (compute window from user last_open_at, return cached if available)
  - Chat (V1): POST /chat/session, POST /chat/:session_id/message (grounded in curated stories only, refuse politics)
- Set up Supabase Auth verification middleware (validate JWT from Supabase in FastAPI)
- Implement rate limiting and input validation
- Set up CORS for Expo dev client
- Create `requirements.txt` with all dependencies
- Create `.env.example` with all required environment variables
Files owned: `backend/`, `supabase/migrations/`

### Teammate 4: "AI/Pipeline Engineer"
Role: Content ingestion, filtering/scoring pipeline, summarization, and recap generation.
Responsibilities:
- Build the news ingestion worker (`backend/app/workers/ingest.py`):
  - Fetch from NewsAPI.org + configurable RSS feeds
  - Parse and normalize into story records
  - Schedule: every 15 minutes
- Build the multi-stage filtering & scoring pipeline (`backend/app/services/pipeline/`):
  - Stage A — Trump/political hard block:
    - Keyword blocklist (Trump, Donald Trump, MAGA, etc.) — configurable
    - Optional: lightweight NER/classifier via LLM to catch indirect references
  - Stage B — Politics intensity scoring:
    - Score 0-1 via LLM prompt or lightweight classifier
    - Default threshold: 0.20 (configurable)
  - Stage C — Positivity/prosocial scoring:
    - Score 0-1 via LLM prompt
    - Default threshold: 0.70 (configurable)
    - Assign category: community, science, health, animals, education, climate_solutions, kindness, other
  - Stage D — Summarization:
    - Generate `summary_plain` (2-3 sentences)
    - Generate `summary_funny` (optional, for recap tone)
- Build the recap generation service (`backend/app/services/recap/`):
  - Input: user last_open_at, topic preferences, blocked keywords, curated story list
  - LLM prompt: system message as GlowFeed narrator (warm, witty, never political)
  - Output: JSON with recap_text (3-6 sentences) + highlight_story_ids (3-6)
  - Cache result per user per time window — don't regenerate on every request
  - Recap content rules: must not mention Trump, politics, or blocked keywords
- Build the chat service (V1) (`backend/app/services/chat/`):
  - Chat grounded ONLY in curated stories (no open web)
  - Politely refuse political or Trump-related questions
  - Maintain session context
- All LLM calls should use OpenAI API (gpt-4o-mini for scoring, gpt-4o for recap/chat)
- Implement cost controls: batch scoring, cache aggressively, avoid redundant LLM calls
- Write seed data script with sample RSS feed URLs
Files owned: `backend/app/services/pipeline/`, `backend/app/services/recap/`, `backend/app/services/chat/`, `backend/app/workers/`

## Coordination Rules

1. **No file conflicts:** Each teammate ONLY edits files in their ownership area. If you need something from another teammate's area, send them a message describing the interface you need.
2. **Shared interfaces:** Frontend Lead and Backend Engineer must agree on API response shapes early. Backend Engineer should create Pydantic schemas first, then Frontend Lead builds TypeScript types to match.
3. **Motion Engineer depends on Frontend Lead:** Motion Engineer should wait for Frontend Lead to create the basic screen components before adding animations and gestures.
4. **AI/Pipeline Engineer depends on Backend Engineer:** Pipeline Engineer should wait for Backend Engineer to create the database models and basic service structure before building the pipeline.
5. **The lead (you) should:**
   - Start by having Backend Engineer and Frontend Lead work in parallel on scaffolding
   - Once scaffolding is done, unblock Motion Engineer and AI/Pipeline Engineer
   - Synthesize progress and handle any cross-team interface issues
   - Do NOT implement code yourself — delegate everything

## Definition of Done

The project is complete when:
- [ ] `supabase start` + `supabase db reset` sets up all tables
- [ ] `cd backend && uvicorn app.main:app --reload` starts without errors
- [ ] `cd frontend && npx expo start` launches the app in Expo Go
- [ ] App opens to RecapScreen with typing animation
- [ ] Swipe up transitions to FeedScreen with haptics
- [ ] Feed shows story cards with press micro-interactions
- [ ] Tapping a card opens StoryDetailScreen
- [ ] Emoji reactions work (post + validate emoji-only)
- [ ] GET /recap returns cached AI-generated recap
- [ ] GET /feed returns filtered positive stories
- [ ] Content pipeline ingests, filters, scores, and summarizes stories
- [ ] Chat V1 works (grounded in curated stories, refuses politics)
- [ ] All animations run at 60fps with correct haptics
- [ ] No hardcoded API keys anywhere
```
