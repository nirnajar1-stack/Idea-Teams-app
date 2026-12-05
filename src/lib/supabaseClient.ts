import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** PostgREST schema for Idea_flow cutover target (qdwuwxqouazqwvsjhobo). */
const DB_SCHEMA = 'work' as const

export function isSupabaseEnabled(): boolean {
  return Boolean(url?.trim() && anonKey?.trim())
}

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!isSupabaseEnabled()) {
    throw new Error('Supabase לא מוגדר — הוסף VITE_SUPABASE_URL ו-VITE_SUPABASE_ANON_KEY ל-.env')
  }
  if (!client) {
    // Runtime schema is `work`; widen via unknown so call sites keep default client typing.
    client = createClient(url!, anonKey!, {
      db: { schema: DB_SCHEMA },
    }) as unknown as SupabaseClient
  }
  return client
}
