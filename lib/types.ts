// Row shapes for supabase/migrations/0001_init.sql.

export type Vertical = 'ACADEMY' | 'VERT';
export type ContentCategory = 'LOWER' | 'UPPER';
export type UserRole = 'free' | 'paid' | 'admin';

export interface Profile {
  id: string;
  username: string | null;
  email: string | null;
  role: UserRole;
  created_at: string;
}

interface ContentBase {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  vertical: Vertical;
  type_of_content: ContentCategory;
  image_url: string | null;
}

export interface Program extends ContentBase {
  intro_video_id: string | null;
  is_premium: boolean;
  is_recent: boolean;
  is_featured: boolean;
}

export interface Workout extends ContentBase {
  session_video_id: string | null;
  is_premium: boolean;
}

export interface ProgramDay {
  id: string;
  day_of_week: number;
  workout: Pick<Workout, 'id' | 'title' | 'subtitle'> | null;
}

export interface ProgramWeek {
  id: string;
  position: number;
  title: string | null;
  program_days: ProgramDay[];
}

export interface ProgramMonth {
  id: string;
  position: number;
  title: string | null;
  program_weeks: ProgramWeek[];
}

export interface ProgramDetail extends Program {
  program_months: ProgramMonth[];
}
