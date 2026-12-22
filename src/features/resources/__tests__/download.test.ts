import { downloadName, formatSize } from '../download';

const url = 'https://scubaboard.com/resources/dive-log.123/download';

test('downloadName reads Content-Disposition', () => {
  expect(downloadName('attachment; filename="Dive Log.pdf"', url)).toBe('Dive Log.pdf');
  expect(downloadName("attachment; filename*=UTF-8''Tauchen%20%C3%BC.pdf", url)).toBe('Tauchen ü.pdf');
});

test('downloadName falls back to the URL', () => {
  expect(downloadName(null, 'https://scubaboard.com/data/file%20one.zip')).toBe('file one.zip');
  expect(downloadName(null, 'https://scubaboard.com/')).toBe('download');
});

test('downloadName never escapes the folder', () => {
  expect(downloadName('attachment; filename="../../etc/passwd"', url)).toBe('_.._etc_passwd');
  expect(downloadName('attachment; filename=".."', url)).toBe('download');
});

test('formatSize', () => {
  expect(formatSize(1)).toBe('1 byte');
  expect(formatSize(900)).toBe('900 bytes');
  expect(formatSize(340 * 1024)).toBe('340 KB');
  expect(formatSize(2036241)).toBe('1.9 MB');
  expect(formatSize(25 * 1024 * 1024)).toBe('25 MB');
});
