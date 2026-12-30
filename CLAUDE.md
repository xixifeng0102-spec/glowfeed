# GlowFeed

A positive-news aggregator app that only surfaces socially positive news, aggressively filters out Trump-related / highly political content, and starts with a Recap-First opening screen before users swipe up into the feed.

## Tech Stack

- **Frontend:** React Native (Expo) — iOS + Android
  - `react-native-gesture-handler` for swipe gestures
  - `react-native-reanimated` v3 for 60fps spring animations
  - `expo-haptics` for tactile feedback
  - `react-navigation` for screen routing
- **Backend:** Python (FastAPI)
  - Async endpoints with `asyncpg` / SQLAlchemy 2.0
  - Content ingestion worker (RSS + NewsAPI)
  - Multi-stage filtering & scoring pipeline
  - LLM-powered summarization & recap generation
- **Database:** Supabase Cloud (Postgres)
  - Project: `xaxgkqzjclwvccakdckl.supabase.co`
  - Supabase Auth for anonymous/Google login (cloud dashboard for auth config)
  - `@supabase/supabase-js` for frontend auth, backend validates Supabase JWTs directly
- **AI/LLM:** OpenAI API (or Anthropic) for content scoring, summarization, and recap
- **News Sources:** NewsAPI.org + RSS feeds

## Project Structure

```
glowfeed/
├── frontend/          # React Native Expo app
│   ├── app/           # Expo Router screens
│   ├── components/    # Shared UI components
│   ├── hooks/         # Custom hooks
│   ├── lib/           # API client, supabase client, constants
│   ├── motion/        # Animation configs (motion.ts)
│   └── types/         # TypeScript types
├── backend/           # FastAPI application
│   ├── app/
│   │   ├── api/       # Route handlers
│   │   ├── core/      # Config, security, database
│   │   ├── models/    # SQLAlchemy models
│   │   ├── schemas/   # Pydantic schemas
│   │   ├── services/  # Business logic
│   │   ├── workers/   # Ingestion & scoring cron
│   │   └── main.py    # FastAPI entry point
│   ├── requirements.txt
│   └── alembic/       # DB migrations
├── supabase/          # Supabase config & migrations (push to cloud via supabase db push)
├── local.env          # Local secrets (gitignored)
├── CLAUDE.md          # This file
└── README.md
```

## Key Design Decisions

- **Recap-First UX:** App always opens to recap screen, never directly to feed
- **Content Pipeline (multi-stage):**
  1. Stage A: Hard block Trump/political keywords + NER
  2. Stage B: `politics_intensity` score (0-1), drop if > 0.20
  3. Stage C: `positivity_score` (0-1), keep if >= 0.70
  4. Stage D: Generate `summary_plain` + optional `summary_funny`
- **Emoji-only comments:** Strictly enforced, no text allowed
- **Haptics are signals:** Follow the haptics mapping precisely:
  - `impactLight` — taps and opens
  - `impactMedium` — commit/success moments
  - `selectionChanged` — toggles/thresholds/picker
  - `notificationWarning` — invalid input/errors
- **Performance:** 60fps target, FlatList virtualization, no heavy shadows, cache recap results

## Local Development

```bash
# Backend
cd backend
python -m venv venv && source venv/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --env-file ../local.env

# Frontend
cd frontend
pnpm install
npx expo start
```

## Database Migrations

Migrations live in `supabase/migrations/`. To push to cloud Supabase:

```bash
supabase link --project-ref xaxgkqzjclwvccakdckl
supabase db push
```

Auth settings (anonymous sign-ins, Google OAuth) must be configured via the Supabase Cloud Dashboard at https://supabase.com/dashboard/project/xaxgkqzjclwvccakdckl/auth/providers.

## Environment Variables (local.env)

```
SUPABASE_URL=https://xaxgkqzjclwvccakdckl.supabase.co
SUPABASE_ANON_KEY=<from Supabase dashboard>
SUPABASE_SERVICE_ROLE_KEY=<from Supabase dashboard>
SUPABASE_JWT_SECRET=<from Supabase dashboard > Settings > API > JWT Secret>
DATABASE_URL=<from Supabase dashboard > Settings > Database > Connection string>
OPENAI_API_KEY=<your key>
NEWS_API_KEY=<your newsapi.org key>
GOOGLE_CLIENT_ID=<from Google Cloud Console>
```

## Agent Team File Ownership (CRITICAL)

To prevent merge conflicts, each teammate MUST only edit files in their designated area:

- **Frontend Lead:** `frontend/app/`, `frontend/components/`, `frontend/hooks/`, `frontend/lib/`, `frontend/types/`, `frontend/package.json`, `frontend/app.json`
- **Motion/Interaction:** `frontend/motion/`, `frontend/components/gestures/`, `frontend/components/animations/`
- **Backend:** `backend/`, `supabase/migrations/`
- **AI/Content Pipeline:** `backend/app/services/pipeline/`, `backend/app/workers/`, `supabase/functions/recap/`

## Code Style

- TypeScript strict mode for frontend
- Python type hints everywhere for backend
- Pydantic V2 for all schemas
- Async/await for all I/O operations
- Beginner-friendly code with clear comments

## Sound Notification (macOS)

IMPORTANT: Play a notification sound in these situations:

1. After an agent finishes its job
2. After finishing your response to the user (so they know you're done)
3. When asking for permission or waiting for the user's response to decide the next action `Accept this plan?`

```bash
afplay /System/Library/Sounds/Funk.aiff
```

This uses macOS's built-in `afplay` command to play system sounds.

## Auto Progress Check

IMPORTANT: When background agents are running, automatically check their progress every 2 minutes. Count the files created in each agent's ownership area and report a brief status update. Do NOT wait for the user to ask — proactively run `check progress` on a loop.

## Testing (CRITICAL)

IMPORTANT: Every backend and frontend task/feature MUST include tests. A task is NOT complete until all tests pass.

### Backend (pytest)

```bash
cd backend
source venv/bin/activate
python -m pytest tests/ -v
```

- Tests live in `backend/tests/`
- Shared fixtures in `backend/tests/conftest.py`
- Config: `backend/pytest.ini` (asyncio_mode = auto)
- Use `MagicMock` / `AsyncMock` to mock DB sessions and external APIs (OpenAI)
- For DB result objects, use `MagicMock` (not AsyncMock) since `scalar_one_or_none()` and `scalars().all()` are sync methods
- All new endpoints and service functions need test coverage

### Frontend (Jest)

```bash
cd frontend
pnpm test
```

- Tests live in `frontend/__tests__/`
- Config: `frontend/jest.config.js` (ts-jest transform)
- Global mocks in `frontend/jest.setup.js` (react-native, AsyncStorage, expo-router, supabase, expo-haptics)
- Test logic and data flow, not component rendering (avoids RN setup complexity)
- All new hooks, utilities, and business logic need test coverage

### Test-First Workflow

1. Write/update tests for the feature
2. Run tests — verify they fail for the right reason
3. Implement the feature
4. Run tests — all must pass
5. Only THEN consider the task complete

## Testing with Maestro (CRITICAL)

IMPORTANT: After completing any new feature or task, you MUST test the functionality using the Maestro MCP tool. Follow this loop:

1. Finish the feature/task
2. Use Maestro MCP to test the functionality
3. If the test fails, analyze the error, fix it, and re-test using Maestro MCP
4. Repeat step 3 until the functionality works correctly

Do NOT consider a feature complete until it passes Maestro testing.

## Supabase Edge Functions — JWT Verification

When deploying edge functions that call external API services (e.g., OpenAI), always check if the external service's JWT/auth conflicts with Supabase's default "Verify JWT with legacy secret" option. Supabase edge functions verify incoming JWTs at the infrastructure level before your code runs — if the project uses ES256 tokens (newer Supabase projects), this legacy HS256 check will reject valid user tokens.

If you find a conflict, disable JWT verification for the edge function and handle auth in your code via `supabase.auth.getUser()`:

```bash
supabase functions deploy <function-name> --project-ref xaxgkqzjclwvccakdckl --no-verify-jwt
```

## Deprecated Code

When migrating functionality (e.g., from Python backend to Supabase Edge Functions), move the old files to `backend/_deprecated/<feature>/` instead of deleting them. Include a short `README.md` explaining where the logic moved. This prevents confusion about which code is active.

Current deprecated code:
- `backend/_deprecated/recap/` — recap generation moved to `supabase/functions/recap/` edge function

## Interface Update Task Workflow (CRITICAL)

IMPORTANT: Follow this workflow for the interface update tasks defined in `docs/INIT_INTERFACE_UPDATE.md`:

1. Pick the next incomplete task from the Task Todo List (in order, Task 1 → Task 9)
2. Implement the task fully
3. Write detailed tests for every function and UI component:
   - **Functions / hooks / utilities:** Write Jest unit tests in `frontend/__tests__/`
   - **UI components:** Write Maestro E2E tests using Maestro MCP and place in `.maestro/`
   - Tests must be thorough — cover happy path, edge cases, and error states
4. Run all tests. ALL tests must pass before proceeding
5. Mark the completed checkboxes `- [x]` in `docs/INIT_INTERFACE_UPDATE.md` for each sub-task
6. Commit with a descriptive message and push to GitHub
7. Automatically start the next task — do NOT stop and ask the user
8. Repeat until all 9 tasks are complete

A task is NOT complete until:
- All Jest tests pass (`cd frontend && pnpm test`)
- All Maestro UI tests pass (via Maestro MCP)
- The checkboxes are marked `[x]` in the doc

Do NOT ask for permission at any step. Do NOT pause between tasks. Just execute continuously.

## Available Skills

- check the skills in .claude/skills
