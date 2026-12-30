-- Track which stories each user has read (for recap "away since" calculation)
CREATE TABLE story_reads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_story_reads_user_story UNIQUE (user_id, story_id)
);

CREATE INDEX ix_story_reads_user_read_at ON story_reads (user_id, read_at DESC);
