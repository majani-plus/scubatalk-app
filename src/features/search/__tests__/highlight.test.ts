import { splitHighlights } from '../highlight';

test('splitHighlights', () => {
  expect(splitHighlights('Sorb duration in cold water', 'sorb cold')).toEqual([
    { text: 'Sorb', match: true },
    { text: ' duration in ', match: false },
    { text: 'cold', match: true },
    { text: ' water', match: false },
  ]);
  expect(splitHighlights('Is C++ (or c) fine?', 'c++ "(or"')).toEqual([
    { text: 'Is ', match: false },
    { text: 'C++', match: true },
    { text: ' ', match: false },
    { text: '(or', match: true },
    { text: ' c) fine?', match: false },
  ]);
  expect(splitHighlights('Nothing', '   ')).toEqual([{ text: 'Nothing', match: false }]);
  expect(splitHighlights('nitrox', 'nitrox')).toEqual([{ text: 'nitrox', match: true }]);
});
