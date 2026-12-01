import { describe, expect, it } from 'vitest';
import { DEFAULT_LOGIN_METHODS, parseLoginMethods } from './login-methods';

describe('parseLoginMethods', () => {
  it('defaults to email + wallet (no Google/Apple until their OAuth is set up)', () => {
    expect(parseLoginMethods(undefined)).toEqual(DEFAULT_LOGIN_METHODS);
    expect(parseLoginMethods('')).toEqual(['email', 'wallet']);
  });

  it('keeps known methods in order, drops unknown ones and duplicates', () => {
    expect(parseLoginMethods(' Email, sms ,wallet,twitter,email ')).toEqual(['email', 'sms', 'wallet']);
  });

  it('falls back to the default when nothing valid is named', () => {
    expect(parseLoginMethods('twitter,discord')).toEqual(DEFAULT_LOGIN_METHODS);
  });
});
