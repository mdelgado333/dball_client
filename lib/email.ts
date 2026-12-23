// Loose email check for the auth forms. Supabase does the real validation; this
// only catches obvious typos. It must accept plus addressing (name+tag@…), long
// TLDs (.photography) and subdomains, which the old regex rejected.
export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(email.trim());
