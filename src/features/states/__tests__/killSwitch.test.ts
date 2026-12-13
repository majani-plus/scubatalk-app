import { parseStatus } from '../killSwitch';

test('kill switch fails open and honours minVersion', () => {
  expect(parseStatus(null).disabled).toBe(false);
  expect(parseStatus('x').disabled).toBe(false);
  expect(parseStatus({ disabled: 'yes' }).disabled).toBe(false);
  expect(parseStatus({ disabled: true, message: 'Paused' })).toEqual({ disabled: true, message: 'Paused' });
  expect(parseStatus({ minVersion: '1.2.0' }, '1.1.9').disabled).toBe(true);
  expect(parseStatus({ minVersion: '1.2.0' }, '1.2.0').disabled).toBe(false);
  expect(parseStatus({ hiddenPosts: [5, 'x', -1, 7], hiddenMembers: 3 })).toMatchObject({
    hiddenPosts: [5, 7],
    hiddenMembers: undefined,
  });
});
