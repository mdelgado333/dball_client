import { supabase } from '../lib/supabase';
import type { ContentCategory, Program, ProgramDetail } from '../lib/types';

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

class ProgramService {
  // Writes are admin-only under RLS and are done from the dashboard, so the
  // client only reads.

  getProgramsByCategory = async (category: ContentCategory): Promise<Program[]> => {
    const { data, error } = await supabase
      .from('programs')
      .select('*')
      .eq('vertical', 'VERT')
      .eq('type_of_content', category)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  };

  getProgramById = async (programId: string): Promise<ProgramDetail | null> => {
    const { data, error } = await supabase
      .from('programs')
      .select(`
        *,
        program_months (
          id, position, title,
          program_weeks (
            id, position, title,
            program_days ( id, day_of_week, workout:workouts ( id, title, subtitle ) )
          )
        )
      `)
      .eq('id', programId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;

    const program = data as unknown as ProgramDetail;
    program.program_months.sort(byPosition);
    for (const month of program.program_months) {
      month.program_weeks.sort(byPosition);
      for (const week of month.program_weeks) {
        week.program_days.sort((a, b) => a.day_of_week - b.day_of_week);
      }
    }
    return program;
  };
}

export default new ProgramService();
