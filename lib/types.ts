// Row shapes for supabase/migrations that the app reads directly. Program
// content has its own row and app types in lib/content.ts.

export type UserRole = 'free' | 'paid' | 'admin';

export interface Profile {
  id: string;
  username: string | null;
  email: string | null;
  role: UserRole;
  created_at: string;
}
