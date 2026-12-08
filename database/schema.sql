-- Greeniverse Eco-Campus Open House
-- PostgreSQL schema for Contabo VPS

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS kiosk_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS generated_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT,
  activity_slug TEXT NOT NULL,
  prompt TEXT,
  style TEXT,
  file_name TEXT NOT NULL,
  public_url TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_generated_images_created_at
  ON generated_images(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_generated_images_activity
  ON generated_images(activity_slug);
