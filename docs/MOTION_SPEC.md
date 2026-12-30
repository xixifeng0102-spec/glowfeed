# GlowFeed — Interaction & Motion Spec

> **Priority:** The app must feel *premium* and *buttery* like Robinhood: micro-interactions, haptics, spring physics, and zero-jank transitions.
> **Non-negotiable:** Delight is a feature.

---

## 1) Global Motion Principles

### 1.1 Animation style

- Prefer **spring / physics-based** animations over linear tweens.
- Use **subtle overshoot** and **settle** (never bouncy-cartoon).
- Everything responds to touch **immediately** (< 50ms perceived latency).

### 1.2 Timing guidelines (defaults)

- Tap feedback: **80–120ms**
- Small transitions (buttons, toggles): **120–180ms**
- Screen transitions: **220–320ms**
- Springs: critically damped feel; settle within **350–500ms**
- Avoid long easing; "fast in, gentle out".

### 1.3 Haptics philosophy (Robinhood-like)

- Haptics are **signals**, not noise.
- Use **small, consistent** patterns.
- Never spam: rate-limit repeating haptics during drags/scroll.

---

## 2) The Core Delight: Recap-First Screen

### 2.1 Recap Screen Layout (unchanged)

- Fullscreen near-black background with orange glow gradient.
- Center: "ChatGPT-like" recap text with a typing cursor.
- Bottom: "Swipe up for the feed" pill + chevron.

### 2.2 "Typing" / generation feel

- If recap is streaming: show **cursor** and **text reveal** (token-by-token or chunked).
- While waiting: show 3-dot typing indicator.
- Provide a **soft shimmer skeleton** for the text block (very subtle).

### 2.3 Swipe-up gesture (must feel premium)

Gesture behavior:

- User can drag the screen upward; progress maps 1:1 with finger.
- **Threshold:** if drag distance >= 22% of screen height OR velocity >= 1200px/s → commit transition.
- Else → snap back with spring.

Visuals:

- Recap content scales down slightly (e.g., 1.0 → 0.97) and fades a touch as user drags.
- The feed underneath becomes visible with parallax (feed moves slower than finger at first).

Haptics during swipe:

- **On swipe start:** `light` impact once.
- **At threshold crossing (first time only per gesture):** `selectionChanged` tick.
- **On commit (transition completes):** `medium` impact.
- **On cancel (snap back):** `light` impact.

Accessibility fallback:

- "Go to Feed" button triggers the same transition programmatically (with the same haptics).

---

## 3) Feed Screen: Robinhood-grade Scroll & Cards

### 3.1 Feed entry animation (from Recap)

- When entering feed, top content slightly slides in with a spring (tiny).
- No heavy animations; it should feel "instant" not "animated".

### 3.2 Scroll feel

- Keep 60fps+; avoid heavy shadows and expensive blur.
- Use **momentum** tuned like iOS: no jitter, no stutters.
- On reaching top + pull-to-refresh:
  - Orange glow "breathes" slightly.
  - Haptic: one `selectionChanged` at refresh trigger.
  - While refreshing: subtle spinner with orange accent.

### 3.3 Story card micro-interactions

Card behaviors:

- On press-in: card scales to **0.985** and shadow/glow intensifies slightly.
- On release: spring back to 1.0.
- Add a small "orange edge glow" on press (not always visible).

Haptics:

- On card open: `light` impact.
- On save/bookmark (if enabled): `selectionChanged` tick.

---

## 4) Story Detail: In-app Reader + Emoji-only Thread

### 4.1 Reader opening transition

- Use a shared-element-ish feel:
  - Card morphs into detail container (or fake it with a smooth fade + slight scale).
- Haptic: `light` impact on open.

### 4.2 Emoji reactions/comments (crisp and satisfying)

Emoji picker:

- Tap reaction button opens a bottom sheet with emojis.
- Bottom sheet: spring up (fast).
- Haptic: `selectionChanged` on open.

Emoji selection:

- On emoji tap:
  - Emoji pops (scale 1.0 → 1.25 → 1.0 quickly).
  - Haptic: `light` impact.
- Posting success:
  - Small confetti-like sparkle optional (minimal).
  - Haptic: `medium` impact (only on success).

Validation:

- Reject any non-emoji content.
- If rejected:
  - Shake animation (subtle)
  - Haptic: `notificationWarning`

---

## 5) Recap Highlights (Optional but premium)

If recap returns `highlight_story_ids`:

- Show 3–6 mini highlight chips/cards under the recap text.
- Chips animate in sequentially (stagger 40–60ms).
- Tapping a highlight:
  - Haptic: `light`
  - Opens story detail with shared transition.

---

## 6) Chat (V1): "Terminal smooth" interactions

- Chat input bar anchored; expands smoothly.
- Send button:
  - press-in scale 0.96
  - haptic `selectionChanged` on send
- Assistant streaming:
  - cursor + subtle "typing" feel
  - no layout jumping (reserve space; avoid reflow jank)

---

## 7) Performance Requirements (to actually feel like Robinhood)

Hard requirements:

- Maintain **60fps** on mid-tier Android devices.
- No blocking JS thread during scroll.
- Use virtualization for lists (FlatList with proper windowing).
- Avoid heavy drop shadows; prefer subtle gradients.
- Preload story detail (title + summary) when possible.
- Cache recap result; never block UI waiting on LLM.

---

## 8) Implementation Notes (for code generator)

### 8.1 Recommended stack (React Native Expo)

- Gestures: `react-native-gesture-handler`
- Animations: **Reanimated 3** (preferred for 60fps gestures)
- Haptics:
  - `expo-haptics` (simple) OR `react-native-haptic-feedback` (more control)

### 8.2 Haptics mapping

- `selectionChanged` for toggles/thresholds/picker movements
- `impactLight` for taps and opens
- `impactMedium` for commit/success moments
- `notificationWarning` for invalid input / errors

### 8.3 Motion constants (define once)

Create a shared `motion.ts`:

- spring config for:
  - `SNAP_BACK_SPRING`
  - `SHEET_SPRING`
  - `CARD_PRESS_SPRING`
- threshold + velocity constants for swipe-to-feed

### 8.4 Rate limiting haptics

- During drag: do not fire more than once per 120ms
- Threshold tick fires once per gesture (track state)

---

## 9) Acceptance Criteria (Interaction "feel")

- Recap-first always loads instantly (even if text is still generating).
- Swipe-up feels native:
  - threshold + velocity commit works
  - snap back is springy and stable
  - haptics fire exactly as specified
- Cards feel "pressable" with micro-scale + glow.
- Emoji interactions feel satisfying and never spammy.
- No jank during scroll; list virtualization is correct.
