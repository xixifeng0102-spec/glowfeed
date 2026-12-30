/**
 * Chat Edge Function
 *
 * AI-powered chat about positive news, powered by OpenAI GPT-4o.
 * Handles session creation and message sending via body.action.
 *
 * Actions:
 *   - create_session: Generate a new chat session UUID
 *   - send_message: Send a user message and get an AI reply
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ---------------------------------------------------------------------------
// Politics filter — ported from backend/app/services/chat/politics_filter.py
// ---------------------------------------------------------------------------
const POLITICAL_KEYWORDS: string[] = [
  // Trump-specific
  "trump", "donald trump", "maga", "make america great again", "mar-a-lago", "trumpism",
  // US politicians
  "biden", "joe biden", "kamala harris", "desantis", "ron desantis",
  "pence", "mike pence", "pelosi", "nancy pelosi", "mcconnell",
  "mitch mcconnell", "aoc", "ocasio-cortez", "obama", "hillary clinton",
  // Parties
  "republican", "democrat", "gop", "libertarian party", "green party",
  // Political bodies / concepts
  "congress", "senate", "house of representatives", "capitol hill",
  "white house", "supreme court", "scotus", "electoral college", "executive order",
  // Broader political terms
  "election", "ballot", "voter fraud", "gerrymander", "impeach", "impeachment",
  "indictment", "insurrection", "january 6", "jan 6", "classified documents",
  "partisan", "left wing", "left-wing", "right wing", "right-wing",
  "conservative", "liberal", "progressive", "red state", "blue state",
  "swing state", "political party", "government shutdown", "filibuster",
  "lobbyist", "lobbying", "legislation", "policy debate", "gun control",
  "abortion", "roe v wade", "immigration ban", "border wall", "deficit",
  "national debt", "gerrymandering", "voter suppression",
];

const POLITICS_PATTERN = new RegExp(
  "\\b(?:" +
    POLITICAL_KEYWORDS.map((kw) =>
      kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    ).join("|") +
    ")\\b",
  "i"
);

function isPoliticalQuestion(message: string): boolean {
  return POLITICS_PATTERN.test(message);
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const POLITICS_REDIRECT =
  "I'd love to chat about the amazing positive stories we have today instead! " +
  "Is there a particular feel-good topic you're curious about?";

const FALLBACK_MESSAGE =
  "I'm having a bit of trouble right now, but I'm sure there's great news " +
  "to talk about! Try asking me again in a moment.";

const SYSTEM_PROMPT_TEMPLATE = `You are GlowFeed's news buddy. Reply like you're texting a friend — short, witty, almost headline-style. Keep it to 1-3 sentences unless the question genuinely needs more detail. Never write essays. Be warm and a little funny.
You ONLY discuss stories from the GlowFeed curated feed — positive, uplifting stories. If asked about politics, Trump, or controversial topics, politely redirect: 'I'd love to chat about the amazing positive stories we have today instead!'

--- AVAILABLE STORIES ---
{stories_context}`;

const MAX_HISTORY_MESSAGES = 10;
const OPENAI_CHAT_MODEL = "gpt-4o";
const OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface StoryRow {
  id: string;
  title: string;
  summary_plain: string | null;
  raw_snippet: string | null;
  category: string | null;
}

function formatStory(story: StoryRow): string {
  const category = (story.category ?? "general").replace(/_/g, " ").replace(
    /\b\w/g,
    (c) => c.toUpperCase()
  );
  const summary = story.summary_plain ?? story.raw_snippet ?? "";
  return `[${category}] ${story.title}\n${summary}`;
}

/**
 * Resolve the internal users.id from the Supabase auth user.
 * Auto-provisions a row if the user doesn't exist yet.
 */
async function resolveUserId(
  supabase: ReturnType<typeof createClient>,
  authUserId: string,
  isAnonymous: boolean
): Promise<string> {
  // Look up existing user
  const { data: existing } = await supabase
    .from("users")
    .select("id")
    .eq("supabase_auth_id", authUserId)
    .single();

  if (existing) return existing.id;

  // Auto-provision
  const { data: created, error } = await supabase
    .from("users")
    .insert({
      supabase_auth_id: authUserId,
      auth_provider: isAnonymous ? "anonymous" : "google",
    })
    .select("id")
    .single();

  if (error) {
    // Race condition: another request may have inserted first
    const { data: retry } = await supabase
      .from("users")
      .select("id")
      .eq("supabase_auth_id", authUserId)
      .single();
    if (retry) return retry.id;
    throw new Error("Failed to resolve user: " + error.message);
  }

  return created.id;
}

/**
 * Generate an embedding for a text string via OpenAI.
 * Returns null on error (non-blocking).
 */
async function generateEmbedding(
  openaiKey: string,
  text: string
): Promise<number[] | null> {
  try {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: OPENAI_EMBEDDING_MODEL, input: text }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data?.[0]?.embedding ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------
Deno.serve(async (req: Request) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const action: string = body.action;

    // -- Auth: validate JWT ------------------------------------------------
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Missing authorization header" }, 401);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Validate the user's JWT using a user-scoped client
    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user: authUser },
      error: authError,
    } = await supabaseAuth.auth.getUser();

    if (authError || !authUser) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const userId = await resolveUserId(
      supabaseAdmin,
      authUser.id,
      (authUser as Record<string, unknown>).is_anonymous === true
    );

    // -- Route by action ---------------------------------------------------
    if (action === "create_session") {
      const sessionId = crypto.randomUUID();
      return jsonResponse(
        {
          session_id: sessionId,
          user_id: userId,
          story_id: body.story_id ?? null,
          created_at: new Date().toISOString(),
        },
        201
      );
    }

    if (action === "send_message") {
      const sessionId: string = body.session_id;
      const userMessage: string = body.content;

      if (!sessionId || !userMessage?.trim()) {
        return jsonResponse(
          { error: "session_id and content are required" },
          400
        );
      }

      const now = new Date().toISOString();
      const openaiKey = Deno.env.get("OPENAI_API_KEY")!;

      // -- Politics filter -------------------------------------------------
      if (isPoliticalQuestion(userMessage)) {
        await supabaseAdmin.from("chat_messages").insert([
          {
            user_id: userId,
            session_id: sessionId,
            role: "user",
            content: userMessage.trim(),
          },
          {
            user_id: userId,
            session_id: sessionId,
            role: "assistant",
            content: POLITICS_REDIRECT,
          },
        ]);

        return jsonResponse({
          role: "assistant",
          content: POLITICS_REDIRECT,
          created_at: now,
        });
      }

      // -- Load chat history from DB ---------------------------------------
      const { data: history } = await supabaseAdmin
        .from("chat_messages")
        .select("role, content")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true })
        .limit(MAX_HISTORY_MESSAGES);

      // -- Load stories context --------------------------------------------
      const { data: stories } = await supabaseAdmin
        .from("stories")
        .select("id, title, summary_plain, raw_snippet, category")
        .eq("trump_related", false)
        .not("summary_plain", "is", null)
        .order("created_at", { ascending: false })
        .limit(10);

      const storiesContext =
        stories && stories.length > 0
          ? stories.map((s: StoryRow) => formatStory(s)).join("\n\n")
          : "No stories available right now.";

      const systemPrompt = SYSTEM_PROMPT_TEMPLATE.replace(
        "{stories_context}",
        storiesContext
      );

      // -- Build LLM messages ----------------------------------------------
      const llmMessages: Array<{ role: string; content: string }> = [
        { role: "system", content: systemPrompt },
      ];

      // Append conversation history
      if (history) {
        for (const msg of history) {
          llmMessages.push({ role: msg.role, content: msg.content });
        }
      }

      // Append current user message
      llmMessages.push({ role: "user", content: userMessage.trim() });

      // -- Call OpenAI -----------------------------------------------------
      let assistantText: string;
      try {
        const openaiRes = await fetch(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${openaiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: OPENAI_CHAT_MODEL,
              messages: llmMessages,
              temperature: 0.7,
              max_tokens: 200,
            }),
          }
        );

        if (!openaiRes.ok) {
          const errBody = await openaiRes.text();
          console.error("OpenAI API error:", openaiRes.status, errBody);
          assistantText = FALLBACK_MESSAGE;
        } else {
          const openaiJson = await openaiRes.json();
          assistantText =
            openaiJson.choices?.[0]?.message?.content?.trim() ??
            FALLBACK_MESSAGE;
        }
      } catch (err) {
        console.error("OpenAI call failed:", err);
        assistantText = FALLBACK_MESSAGE;
      }

      // -- Generate embedding for Q+A pair --------------------------------
      const pairText = `Q: ${userMessage.trim()}\nA: ${assistantText}`;
      const embedding = await generateEmbedding(openaiKey, pairText);

      // -- Persist messages ------------------------------------------------
      await supabaseAdmin.from("chat_messages").insert([
        {
          user_id: userId,
          session_id: sessionId,
          role: "user",
          content: userMessage.trim(),
        },
        {
          user_id: userId,
          session_id: sessionId,
          role: "assistant",
          content: assistantText,
          ...(embedding ? { embedding: JSON.stringify(embedding) } : {}),
        },
      ]);

      return jsonResponse({
        role: "assistant",
        content: assistantText,
        created_at: now,
      });
    }

    return jsonResponse({ error: "Unknown action" }, 400);
  } catch (err) {
    console.error("Edge function error:", err);
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});
