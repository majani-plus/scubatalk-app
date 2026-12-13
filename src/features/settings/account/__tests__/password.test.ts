import { passwordStrength } from '../password';

test('password strength hint', () => {
  expect(passwordStrength('abc12')).toBe('weak');
  expect(passwordStrength('abcdefgh12')).toBe('fair');
  expect(passwordStrength('Abcdefgh12!x')).toBe('strong');
  expect(passwordStrength('a'.repeat(16))).toBe('strong');
});
