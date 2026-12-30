-- Enable pgvector extension for embedding storage (RAG-ready).
CREATE EXTENSION IF NOT EXISTS vector;

-- Chat messages table: stores full conversation history for display + RAG.
-- Embeddings are only populated on assistant rows (encodes Q+A pair).
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL,
    role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    embedding VECTOR(1536),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_chat_messages_session ON chat_messages (session_id, created_at);
CREATE INDEX ix_chat_messages_user ON chat_messages (user_id, created_at DESC);
