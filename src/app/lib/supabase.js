// lib/supabase.ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = "https://xgthvsxzqsogiglwvvmk.supabase.co";
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhndGh2c3h6cXNvZ2lnbHd2dm1rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3NjkwMjIsImV4cCI6MjA2ODM0NTAyMn0.H-iDoaFv1C3rVEYxjHNvbwyalJiNpF3lpmEi1_sqYtc";

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
