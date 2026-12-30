# Initial Interface Update — Design Spec

## Core Philosophy Shift

**From:** AI motivation app (structure has warmth, content is flat)
**To:** Curated news experience (structure is calm, content has warmth)

> "Don't tell the user to be happy. Let the content make them happy."

**Product positioning:** "Anti-doomscroll News Feed" — not "Positive News App."
The difference is **curated optimism** vs. **artificial positivity**.

---

## 1. Starting Screen → "Daily Brief"

### Current (remove)
- "Welcome back", "Hey there!", "Feeling inspired?", "small steps big changes"
- AI chatbot / motivation vibe

### Target
Minimal, newsroom-style opening. Three headlines, no emotional overlay.

**Final copy structure:**
```
Today

Sunrise Wind project approved again
Iowa wetlands restore endangered fish species
XPeng unveils steer-by-wire SUV

Swipe up
```

- "Today" as header (not a greeting)
- 3 factual headlines (from recap data)
- "Swipe up" as subtle footer prompt
- Summary collapsed / hidden by default

---

## 2. Typography

Use **Inter** throughout. No serif (this is a feed, not longform).

| Element   | Size  | Weight | Line Height | Opacity |
|-----------|-------|--------|-------------|---------|
| Headline  | 20–22 | 600    | 28          | 0.92    |
| Meta      | 13    | —      | —           | 0.6     |
| Footer    | 12    | —      | —           | 0.4     |

---

## 3. Headline Animation — Staggered Reveal

**Not** pure typewriter (too ChatGPT-like). Use a **staggered reveal**:

Each headline animates in sequence:
- `opacity`: 0 → 1
- `translateY`: 6px → 0
- Delay: `index * 120ms`
- Duration: ~500ms per line

Feels like a **newsroom ticker being lit up**.

### Optional: First headline word-by-word type

- Only the **first** headline gets a subtle chunk typewriter effect
- Per-word (not per-letter), ~60ms/word
- Remaining headlines use simple fade-in
- This gives an "alive" feel without chatbot vibes

### ChunkTypewriterText Component

A reusable component with:
- **Chunk-based typing**: 2–4 characters at a time (not letter-by-letter)
- **Punctuation pauses**: comma/period → 140ms, colon → 180ms, em dash → 160ms
- **Random jitter**: ±18ms to avoid mechanical rhythm
- **Orange blinking cursor**: `#F58220` (MSTR-style brand orange), blinks at 500ms
- Cursor only visible during typing, disappears when complete

---

## 4. Swipe Transition — "Curtain Break"

StartScreen → Feed must feel like a **breakthrough**, not a normal scroll.

**Implementation:**
- StartScreen and Feed are **two separate screens** (not one scrollable list)
- Vertical shared transition with gesture handler
- Gesture threshold: `translationY < -80` triggers navigation to Feed

**Animation:**
- Starting screen: slides up and fades (`translateY` follows gesture, opacity interpolates)
- Feed: pushes up from below (`translateY: gestureY + screenHeight`)
- Background is continuous (no flash/cut)

Use `react-native-reanimated` + `react-native-gesture-handler`.

---

## 5. Accent Color

- **Primary orange**: `#F58220` (MSTR-style, stable on dark backgrounds)
- **Brighter alternative**: `#FF6A00` (for buttons/strong emphasis)
- Used for: typewriter cursor, interactive highlights

---

## 6. Feed Cards

| Change              | Current          | Target                    |
|---------------------|------------------|---------------------------|
| Card style          | Elevated/shadow  | Flat, minimal             |
| Headline weight     | Low              | High (primary element)    |
| Tag/category weight | High             | Low (secondary, subdued)  |

---

## 7. Navigation Restructure

### Current
`Settings | Feed | Chat` (3 tabs, chat as top-level)

### Target
`Feed | Search | Profile`

- **Feed** is the core product — always primary
- **Chat** moves inside story pages: "Ask AI about this story" (contextual, not global)
- Chat as a top-level tab makes the app feel like "news + chatbot" — confusing

---

## 8. Story Page

| Element         | Behavior                                    |
|-----------------|---------------------------------------------|
| Original source | Shown first (headline + source link)        |
| AI summary      | Hidden by default, expandable               |
| AI is invisible | User reads news, not AI output              |

---

## 9. Reactions (Emoji Comments)

### Current
Open emoji set (Reddit vibe)

### Target
Curated reaction set — fewer, more intentional:

- 👍 **Interesting**
- ❤️ **Inspiring**
- 🔥 **Important**

Less is more. News product, not social media.

---

## Implementation Priority

1. **Starting screen** — Daily Brief layout + staggered headline animation
2. **Swipe transition** — Curtain break gesture from start → feed
3. **Typography** — Inter font, weight/size hierarchy
4. **Feed cards** — Flatten, headline-first
5. **Navigation** — Remove Chat tab, add to story page
6. **Story page** — Source-first, AI summary collapsed
7. **Reactions** — Curated set

---

## Task Todo List

### Task 1: Starting Screen — Daily Brief Layout
- [x] Remove all greeting/motivation text ("Welcome back", "Hey there!", "Feeling inspired?", "small steps big changes")
- [x] Replace with "Today" header + 3 factual headlines from recap data
- [x] Add "Swipe up" footer prompt (fontSize 12, opacity 0.4)
- [x] Apply Inter font with correct typography hierarchy (headline 20-22/600, meta 13/0.6, footer 12/0.4)

### Task 2: ChunkTypewriterText Component
- [x] Create `frontend/components/ChunkTypewriterText.tsx` component
- [x] Implement chunk-based typing (2-4 chars at a time, not letter-by-letter)
- [x] Add punctuation pauses (comma/period 140ms, colon 180ms, em dash 160ms)
- [x] Add random jitter (±18ms) for natural rhythm
- [x] Add orange blinking cursor (`#F58220`, 500ms blink interval)
- [x] Cursor disappears when typing completes

### Task 3: Staggered Headline Reveal Animation
- [x] First headline uses ChunkTypewriterText (word-by-word, ~60ms/word)
- [x] Remaining headlines use fade-in (opacity 0→1, translateY 6→0, 500ms duration)
- [x] Stagger delay: `index * 120ms` between each headline
- [x] Use `react-native-reanimated` shared values + `withDelay`/`withTiming`

### Task 4: Swipe Transition — "Curtain Break"
- [x] Make StartScreen and Feed two separate screens (not one scrollable list)
- [x] Add vertical gesture handler (react-native-gesture-handler)
- [x] Gesture threshold: `translationY < -80` triggers navigation to Feed
- [x] Starting screen slides up + fades (translateY follows gesture, opacity interpolates)
- [x] Feed pushes up from below (translateY: gestureY + screenHeight)
- [x] Background continuous (no flash/cut between screens)

### Task 5: Accent Color System
- [x] Define color constants: primary orange `#F58220`, bright orange `#FF6A00`
- [x] Apply to typewriter cursor
- [x] Apply to interactive highlights across the app

### Task 6: Feed Cards — Flatten & Headline-First
- [x] Remove card shadows/elevation → flat, minimal style
- [x] Increase headline font weight (primary visual element)
- [x] Reduce tag/category visual weight (secondary, subdued)

### Task 7: Navigation Restructure
- [x] Change tab bar from `Settings | Feed | Chat` to `Feed | Search | Profile`
- [x] Remove Chat as a top-level tab
- [x] Feed becomes the primary/default tab
- [x] Move Settings into Profile screen

### Task 8: Story Page — Source-First, AI Invisible
- [x] Show original source first (headline + source link)
- [x] AI summary hidden by default, expandable on tap
- [x] Add "Ask AI about this story" chat button inside story page
- [x] AI presence should feel invisible — user reads news, not AI output

### Task 9: Reactions — Curated Set
- [x] Replace open emoji set with 3 curated reactions
- [x] 👍 Interesting / ❤️ Inspiring / 🔥 Important
- [x] Update reaction UI to show these 3 options only
- [x] Update backend to handle the new reaction types
