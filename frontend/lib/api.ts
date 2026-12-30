/**
 * API Client for GlowFeed Backend
 *
 * Typed HTTP client with Bearer token authentication.
 * All methods correspond to backend endpoints.
 */
import { API_BASE_URL, FEED_PAGE_SIZE } from "./constants";
import { supabase } from "./supabase";
import type {
  User,
  Story,
  StoryDetail,
  FeedResponse,
  EmojiComment,
  Recap,
  ChatSession,
  ChatMessage,
} from "../types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Read the current Supabase session access token.
 * Returns null when no user is logged in yet.
 */
async function getToken(): Promise<string | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Generic fetch wrapper that adds auth headers and parses JSON.
 * Throws on non-2xx responses so callers can handle errors.
 */
async function request<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string
): Promise<T> {
  const token = accessToken ?? await getToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  // Attach Bearer token when available
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const method = options.method ?? "GET";
  const url = `${API_BASE_URL}${path}`;

  console.log(`[API] → ${method} ${url}`);

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (err) {
    // Network-level failure (DNS, connection refused, timeout, etc.)
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[API] ✗ ${method} ${url} — network error: ${message}`);
    throw new Error(`Network error: ${message} (url: ${url})`);
  }

  console.log(`[API] ← ${method} ${url} — ${response.status}`);

  // Handle non-JSON 204 No Content responses
  if (response.status === 204) {
    return undefined as unknown as T;
  }

  let data: any;
  try {
    data = await response.json();
  } catch {
    console.error(`[API] ✗ ${method} ${url} — failed to parse JSON response`);
    throw new Error(`API ${response.status}: invalid JSON response`);
  }

  if (!response.ok) {
    const message = data?.detail ?? response.statusText;
    console.error(`[API] ✗ ${method} ${url} — ${response.status}: ${message}`);
    throw new Error(`API ${response.status}: ${message}`);
  }

  return data as T;
}

// ---------------------------------------------------------------------------
// Auth / User endpoints
// ---------------------------------------------------------------------------

/** Fetch the currently authenticated user's profile. */
export async function getMe(accessToken?: string): Promise<User> {
  console.log("[API] getMe()");
  return request("/me", {}, accessToken);
}

/** Update topic preferences and blocked keywords. */
export async function updatePreferences(body: {
  topic_preferences?: Record<string, unknown> | null;
  blocked_keywords?: string[] | null;
  settings?: Record<string, unknown> | null;
}): Promise<User> {
  console.log("[API] updatePreferences()", body);
  return request("/me/preferences", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

/** Record that the user opened the app (used for recap timing). */
export async function recordOpen(): Promise<void> {
  console.log("[API] recordOpen()");
  return request("/me/open", { method: "POST" });
}

// ---------------------------------------------------------------------------
// Feed / Story endpoints
// ---------------------------------------------------------------------------

/**
 * Fetch paginated feed of stories.
 * @param cursor - opaque cursor string for the next page (null = first page)
 * @param topics - optional topic filter array
 */
export async function getFeed(
  cursor?: string | null,
  topics?: string[]
): Promise<FeedResponse> {
  const params = new URLSearchParams();
  params.set("limit", String(FEED_PAGE_SIZE));

  if (cursor) {
    params.set("cursor", cursor);
  }
  if (topics && topics.length > 0) {
    // Send as comma-separated list
    params.set("topics", topics.join(","));
  }

  console.log("[API] getFeed() cursor=%s topics=%s", cursor, topics);
  return request(`/feed?${params.toString()}`);
}

/** Fetch a single story with full detail (content, emoji counts). */
export async function getStory(id: string): Promise<StoryDetail> {
  console.log("[API] getStory(%s)", id);
  return request(`/stories/${id}`);
}

// ---------------------------------------------------------------------------
// Emoji endpoints
// ---------------------------------------------------------------------------

/** Get aggregated emoji reaction counts for a story.
 * Backend returns { story_id, counts } -- we extract just the counts map.
 */
export async function getEmojiCounts(
  storyId: string
): Promise<Record<string, number>> {
  console.log("[API] getEmojiCounts(%s)", storyId);
  const data = await request<{ story_id: string; counts: Record<string, number> }>(
    `/stories/${storyId}/emojis`
  );
  return data.counts;
}

/** Post an emoji reaction to a story. */
export async function postEmoji(
  storyId: string,
  emoji: string
): Promise<EmojiComment> {
  console.log("[API] postEmoji(%s, %s)", storyId, emoji);
  return request(`/stories/${storyId}/emojis`, {
    method: "POST",
    body: JSON.stringify({ emoji }),
  });
}

// ---------------------------------------------------------------------------
// Recap endpoint
// ---------------------------------------------------------------------------

/** Fetch the daily recap (AI-generated summary of today's good news).
 * Calls the Supabase Edge Function (serverless — no Python backend needed). */
export async function getRecap(): Promise<Recap | null> {
  console.log("[API] getRecap()");
  const { data, error } = await supabase.functions.invoke("recap", {});
  if (error) throw new Error(error.message ?? "Failed to fetch recap");
  return data as Recap | null;
}

// ---------------------------------------------------------------------------
// Chat endpoints
// ---------------------------------------------------------------------------

/** Create a new chat session via Supabase Edge Function. */
export async function createChatSession(): Promise<ChatSession> {
  console.log("[API] createChatSession()");
  const { data, error } = await supabase.functions.invoke("chat", {
    body: { action: "create_session" },
  });
  if (error) throw new Error(error.message ?? "Failed to create chat session");
  return data as ChatSession;
}

/** Send a message in a chat session via Supabase Edge Function. */
export async function sendChatMessage(
  sessionId: string,
  message: string
): Promise<ChatMessage> {
  console.log("[API] sendChatMessage(%s)", sessionId);
  const { data, error } = await supabase.functions.invoke("chat", {
    body: { action: "send_message", session_id: sessionId, content: message },
  });
  if (error) throw new Error(error.message ?? "Failed to send message");
  return data as ChatMessage;
}
