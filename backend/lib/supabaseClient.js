const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  // We don't throw here so the server can still boot for local frontend-only
  // development, but every DB call will fail loudly and clearly instead of
  // silently doing nothing.
  console.warn(
    '[supabaseClient] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. ' +
      'Set these in backend/.env before hitting any /api/contracts routes.'
  );
}

// We use the service role key on the backend only, never on the frontend.
// This bypasses Row Level Security so our own route handlers are fully
// responsible for scoping every query to the correct user_id.
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

module.exports = { supabaseAdmin };
