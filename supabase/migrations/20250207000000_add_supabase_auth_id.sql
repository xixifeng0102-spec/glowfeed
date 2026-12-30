-- Add supabase_auth_id to link public.users to auth.users
ALTER TABLE users ADD COLUMN supabase_auth_id UUID UNIQUE;
CREATE INDEX ix_users_supabase_auth_id ON users (supabase_auth_id);
