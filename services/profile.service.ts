// Per-account preferences stored on the user's profiles row.
import { supabase } from '../lib/supabase';
import type { Language } from '../i18n';

const isLanguage = (v: unknown): v is Language => v === 'es' || v === 'en';

async function userId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

const ProfileService = {
  /** The language saved on the account, or null when none was picked yet. */
  async getLanguage(): Promise<Language | null> {
    const id = await userId();
    if (!id) return null;
    const { data, error } = await supabase.from('profiles').select('language').eq('id', id).maybeSingle();
    if (error) throw error;
    return isLanguage(data?.language) ? data.language : null;
  },

  async setLanguage(language: Language): Promise<void> {
    const id = await userId();
    if (!id) return;
    const { error } = await supabase.from('profiles').update({ language }).eq('id', id);
    if (error) throw error;
  },
};

export default ProfileService;
