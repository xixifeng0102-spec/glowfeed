-- GlowFeed initial schema
-- Tables: users, stories, emoji_comments, recaps
-- All PKs are UUID with gen_random_uuid() default
-- All timestamps are TIMESTAMPTZ (timezone-aware)

-- ============================================================================
-- USERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    auth_provider VARCHAR(32) NOT NULL DEFAULT 'guest',
    last_open_at  TIMESTAMPTZ,
    topic_preferences JSONB,
    blocked_keywords  JSONB,
    settings          JSONB
);

-- ============================================================================
-- STORIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS stories (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source              VARCHAR(255),
    title               TEXT NOT NULL,
    url                 TEXT,
    published_at        TIMESTAMPTZ,
    raw_snippet         TEXT,
    image_url           TEXT,
    category            VARCHAR(128),
    politics_intensity  FLOAT NOT NULL DEFAULT 0.0,
    positivity_score    FLOAT NOT NULL DEFAULT 0.5,
    trump_related       BOOLEAN NOT NULL DEFAULT FALSE,
    summary_plain       TEXT,
    summary_funny       TEXT,
    content_extracted   TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_stories_published_at       ON stories (published_at);
CREATE INDEX IF NOT EXISTS ix_stories_category           ON stories (category);
CREATE INDEX IF NOT EXISTS ix_stories_positivity_score   ON stories (positivity_score);
CREATE INDEX IF NOT EXISTS ix_stories_politics_intensity ON stories (politics_intensity);

-- Composite index for the default feed query
CREATE INDEX IF NOT EXISTS ix_stories_feed_filter
    ON stories (trump_related, politics_intensity, positivity_score, published_at DESC);

-- ============================================================================
-- EMOJI COMMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS emoji_comments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id   UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji      VARCHAR(10) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_emoji_comments_story_id ON emoji_comments (story_id);
CREATE INDEX IF NOT EXISTS ix_emoji_comments_user_id  ON emoji_comments (user_id);

-- ============================================================================
-- RECAPS
-- ============================================================================
CREATE TABLE IF NOT EXISTS recaps (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_time           TIMESTAMPTZ NOT NULL,
    to_time             TIMESTAMPTZ NOT NULL,
    recap_text          TEXT,
    highlight_story_ids JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_recaps_user_id    ON recaps (user_id);
CREATE INDEX IF NOT EXISTS ix_recaps_created_at ON recaps (created_at);
