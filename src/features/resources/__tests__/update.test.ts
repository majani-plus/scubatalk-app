import { type UpdateDraft, updateProblem } from '../update';

const base: UpdateDraft = { mode: 'update', title: '', message: '', version: '', source: 'url', url: '' };

test('an update needs a title and a message', () => {
  expect(updateProblem(base)).toBe('title');
  expect(updateProblem({ ...base, title: 'New' })).toBe('message');
  expect(updateProblem({ ...base, title: 'New', message: ' Fixes ' })).toBeUndefined();
});

test('a version needs a version and a file or a web address; notes are optional but paired', () => {
  const v = { ...base, mode: 'version' as const };
  expect(updateProblem(v)).toBe('version');
  expect(updateProblem({ ...v, version: '2.1' })).toBe('url');
  expect(updateProblem({ ...v, version: '2.1', url: 'ftp://x' })).toBe('url');
  expect(updateProblem({ ...v, version: '2.1', url: 'https://apps.apple.com/app/id1' })).toBeUndefined();
  expect(updateProblem({ ...v, version: '2.1', source: 'file' })).toBe('file');
  expect(updateProblem({ ...v, version: '2.1', source: 'file', fileId: 5 })).toBeUndefined();
  expect(updateProblem({ ...v, version: '2.1', source: 'file', fileId: 5, message: 'notes' })).toBe('title');
  expect(updateProblem({ ...v, version: '2.1', source: 'file', fileId: 5, title: 'v2.1' })).toBe('message');
});
