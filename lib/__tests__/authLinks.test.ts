import { parseAuthUrl } from '../authLinks';

jest.mock('../supabase', () => ({ supabase: { auth: { setSession: jest.fn() } } }));

describe('parseAuthUrl', () => {
  it('reads the session from the fragment', () => {
    expect(parseAuthUrl('dball://reset-password#access_token=a.b.c&refresh_token=r1&expires_in=3600&type=recovery')).toEqual({
      kind: 'session',
      accessToken: 'a.b.c',
      refreshToken: 'r1',
      type: 'recovery',
    });
  });

  it('reads an expired-link error', () => {
    expect(
      parseAuthUrl('dball://auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
    ).toEqual({ kind: 'error', code: 'otp_expired', description: 'Email link is invalid or has expired' });
  });

  it('reads errors from the query string too', () => {
    expect(parseAuthUrl('dball://auth/callback?error=server_error')).toMatchObject({ kind: 'error', code: 'server_error' });
  });

  it('ignores links without auth params', () => {
    expect(parseAuthUrl('dball://program/painkillers')).toEqual({ kind: 'none' });
    expect(parseAuthUrl(null)).toEqual({ kind: 'none' });
  });
});
