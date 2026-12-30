/**
 * GlowFeed TypeScript Types
 *
 * These types match the Backend Engineer's Pydantic schemas.
 * Keep in sync with backend/app/schemas/.
 */

// ---------- User ----------

export interface User {
  id: string;
  created_at: string;
  auth_provider: string;
  last_open_at: string | null;
  topic_preferences: Record<string, unknown> | null;
  blocked_keywords: string[] | null;
  settings: Record<string, unknown> | null;
}

// ---------- Story ----------

export interface Story {
  id: string;
  source: string | null;
  title: string;
  url: string | null;
  published_at: string | null;
  image_url: string | null;
  category: string | null;
  politics_intensity: number;
  positivity_score: number;
  trump_related: boolean;
  summary_plain: string | null;
  summary_funny: string | null;
  created_at: string;
}

export interface StoryDetail extends Story {
  raw_snippet: string | null;
  content_extracted: string | null;
  emoji_counts: Record<string, number>;
}

// ---------- Feed ----------

export interface FeedResponse {
  stories: Story[];
  next_cursor: string | null;
}

// ---------- Emoji ----------

export interface EmojiComment {
  id: string;
  story_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

// ---------- Recap ----------

export interface Recap {
  id: string;
  user_id: string | null;
  from_time: string;
  to_time: string;
  recap_text: string | null;
  highlight_story_ids: string[] | null;
  created_at: string;
}

// ---------- Chat ----------

export interface ChatSession {
  session_id: string;
  user_id: string;
  story_id: string | null;
  created_at: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  created_at: string;
}
