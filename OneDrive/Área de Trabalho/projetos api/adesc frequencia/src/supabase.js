import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://fzxezlyzmtsznwfyssgi.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ6eGV6bHl6bXRzem53Znlzc2dpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzExMjI0MjUsImV4cCI6MjA4NjY5ODQyNX0.FbdmAbR7HtAL1BL-5sN1lpp-EBu4fRsEgS7rD4AQkmE'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)