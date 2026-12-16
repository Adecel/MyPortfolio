// Supabase connection, shared by the portfolio and the /admin dashboard.
// Find both values in Supabase: Project Settings → API (Project URL, and the anon / publishable key).
// The key is safe to publish: the database rules only let your admin account change anything.
// While these are empty, the site shows its built-in content and /admin can't sign in.
window.PORTFOLIO_CONFIG = {
  supabaseUrl: 'https://vgnoohedyccsfgetdqpq.supabase.co',
  supabaseAnonKey: 'sb_publishable_t3BXVX4V5FxNmR2wtT8YUQ_w4jn7Olu'
};
