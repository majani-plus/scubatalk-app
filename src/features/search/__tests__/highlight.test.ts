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

test('splitHighlights on snippets', () => {
  const snippet = 'I dive nitrox on every trip. Nitrox analyzers vary... the NITROX fill was fine.';
  const hits = splitHighlights(snippet, 'nitrox fill').filter((x) => x.match);
  expect(hits.map((x) => x.text)).toEqual(['nitrox', 'Nitrox', 'NITROX', 'fill']);
  // Rejoined segments give back the snippet unchanged.
  expect(
    splitHighlights(snippet, 'nitrox fill')
      .map((x) => x.text)
      .join(''),
  ).toBe(snippet);
  // Longest term wins where terms overlap.
  expect(splitHighlights('Wetsuits and wet gloves', 'wet wetsuits')).toEqual([
    { text: 'Wetsuits', match: true },
    { text: ' and ', match: false },
    { text: 'wet', match: true },
    { text: ' gloves', match: false },
  ]);
  // Operators alone highlight nothing.
  expect(splitHighlights('A plain snippet', '+ - ""')).toEqual([{ text: 'A plain snippet', match: false }]);
  expect(splitHighlights('No match here', 'trimix')).toEqual([{ text: 'No match here', match: false }]);
});

test('splitHighlights matches at word starts only', () => {
  expect(splitHighlights('Inside within in', 'in')).toEqual([
    { text: 'In', match: true },
    { text: 'side within ', match: false },
    { text: 'in', match: true },
  ]);
  expect(splitHighlights('Nitroxers (nitrox) re-nitrox 2nitrox', 'nitrox')).toEqual([
    { text: 'Nitrox', match: true },
    { text: 'ers (', match: false },
    { text: 'nitrox', match: true },
    { text: ') re-', match: false },
    { text: 'nitrox', match: true },
    { text: ' 2nitrox', match: false },
  ]);
  expect(splitHighlights('Tauchen über Überdruck', 'über')).toEqual([
    { text: 'Tauchen ', match: false },
    { text: 'über', match: true },
    { text: ' ', match: false },
    { text: 'Über', match: true },
    { text: 'druck', match: false },
  ]);
});
