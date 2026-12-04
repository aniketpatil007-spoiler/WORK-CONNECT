// Supabase client for server-side operations
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('Supabase credentials not configured. Using local JSON storage.');
  module.exports = null;
} else {
  module.exports = createClient(supabaseUrl, supabaseKey);
}