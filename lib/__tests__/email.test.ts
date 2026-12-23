import { isValidEmail } from '../email';

describe('isValidEmail', () => {
  it('accepts real-world addresses', () => {
    for (const e of ['a@b.co', 'miguel+test1@dball.app', 'first.last@sub.example.com', 'x@studio.photography', ' a@b.co ']) {
      expect(isValidEmail(e)).toBe(true);
    }
  });

  it('rejects obvious typos', () => {
    for (const e of ['', 'abc', 'a@b', 'a@b.', 'a b@c.com', 'a@@b.com', '@b.com']) {
      expect(isValidEmail(e)).toBe(false);
    }
  });
});
