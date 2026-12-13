import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export function isSupabaseEnabled(): boolean {
  return Boolean(url?.trim() && anonKey?.trim())
}

function createWorkClient(projectUrl: string, key: string) {
  return createClient(projectUrl, key, {
    db: { schema: 'work' },
  })
}

let client: ReturnType<typeof createWorkClient> | null = null

export function getSupabase(): NonNullable<typeof client> {
  if (!isSupabaseEnabled()) {
    throw new Error('Supabase לא מוגדר — הוסף VITE_SUPABASE_URL ו-VITE_SUPABASE_ANON_KEY ל-.env')
  }
  if (!client) {
    client = createWorkClient(url!, anonKey!)
  }
  return client
}
