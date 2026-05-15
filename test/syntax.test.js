import { normalizeAndValidate } from '../src/services/syntaxValidator.js';

describe('Syntax Validator Service', () => {
  test('should return valid: true for a standard email', () => {
    const result = normalizeAndValidate('test@gmail.com');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('test@gmail.com');
  });

  test('should normalize and validate uppercase emails', () => {
    const result = normalizeAndValidate('USER@GMAIL.COM');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('user@gmail.com');
  });

  test('should detect invalid syntax (missing @)', () => {
    const result = normalizeAndValidate('invalidemail.com');
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('invalid_format');
  });

  test('should remove invisible characters and internal spaces', () => {
    // \u200b is an invisible zero-width space
    const result = normalizeAndValidate(' s uper \u200b@gmail.com ');
    expect(result.normalized).toBe('super@gmail.com');
    expect(result.changes).toContain('trimmed_whitespace');
    expect(result.changes).toContain('removed_invisible_chars');
    expect(result.changes).toContain('removed_internal_spaces');
  });

  test('should detect invalid syntax (double dots)', () => {
    const result = normalizeAndValidate('user..name@gmail.com');
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('consecutive_dots');
  });

  test('should detect invalid syntax (email too long)', () => {
    const longString = 'a'.repeat(250) + '@gmail.com';
    const result = normalizeAndValidate(longString);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('too_long');
  });

  test('should detect invalid syntax (local part too long)', () => {
    const longLocal = 'a'.repeat(65) + '@gmail.com';
    const result = normalizeAndValidate(longLocal);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('local_part_too_long');
  });

  test('should handle empty string', () => {
    const result = normalizeAndValidate('');
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('empty_or_null');
  });

  test('should handle null/undefined', () => {
    expect(normalizeAndValidate(null).valid).toBe(false);
    expect(normalizeAndValidate(undefined).valid).toBe(false);
    expect(normalizeAndValidate(null).reason).toBe('empty_or_null');
  });

  test('should reject multiple @ symbols', () => {
    const result = normalizeAndValidate('user@name@domain.com');
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('multiple_at_symbols');
  });
});
