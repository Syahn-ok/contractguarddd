-- Run this in Supabase SQL Editor (New Query) to enable the new features:
-- Contract Q&A Chat, Negotiation Letter Generator, and Contract Comparison.
-- All three need the full transcribed contract text, which wasn't stored before.

alter table contracts add column if not exists full_text text;

-- (No RLS changes needed — the existing "Users manage their own contracts"
-- policy already covers this new column since it applies to the whole row.)
