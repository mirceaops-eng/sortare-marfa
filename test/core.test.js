const test = require('node:test');
const assert = require('node:assert');
const Core = require('./load-core')();

const ROWS = [
  ['Articol', 'Denumire', 'Mărime', 'Barcode', 'Cantitate'],
  ['7X000345 AF11988', 'Geacă bărbați neagră', 'S', '8050872345671', 2],
  ['7X000345 AF11988', 'Geacă bărbați neagră', 'M', '8050872345688', 1],
  ['3Y123456 BB22', 'Tricou alb copii', '10', '4006381333931', 1],
  ['Total', '', '', '', 4],
];

test('normalizează codurile și articolele', () => {
  assert.strictEqual(Core.normalizeCode('0 0805 0872'), '8050872');
  assert.strictEqual(Core.normalizeCode(8050872345671), '8050872345671');
  assert.strictEqual(Core.normalizeArticle('7x000345 af-11988'), '7X000345AF11988');
});

test('ghicește coloanele dintr-un document cu titlu', () => {
  const g = Core.guessColumns(ROWS);
  assert.deepStrictEqual(
    { article: g.article, name: g.name, size: g.size, barcode: g.barcode, qty: g.qty, headerRows: g.headerRows },
    { article: 0, name: 1, size: 2, barcode: 3, qty: 4, headerRows: 1 },
  );
});

test('ghicește coloanele fără titlu', () => {
  const g = Core.guessColumns(ROWS.slice(1, 4));
  assert.strictEqual(g.barcode, 3);
  assert.strictEqual(g.article, 0);
  assert.strictEqual(g.size, 2);
  assert.strictEqual(g.headerRows, 0);
});

test('indexul sare peste titluri și totaluri și adună cantitățile', () => {
  const idx = Core.buildIndex(ROWS, Core.guessColumns(ROWS));
  assert.strictEqual(idx.items.length, 3);
  assert.strictEqual(idx.byArticle.size, 2);
  assert.strictEqual(idx.byCode.get('8050872345671').qty, 2);
  assert.strictEqual(idx.conflicts.length, 0);
});

test('același barcode pe rânduri repetate ale aceluiași articol se adună', () => {
  const rows = ROWS.slice(0, 2).concat([ROWS[1]]);
  const idx = Core.buildIndex(rows, Core.guessColumns(ROWS));
  assert.strictEqual(idx.byCode.get('8050872345671').qty, 4);
  assert.strictEqual(idx.conflicts.length, 0);
});

test('același barcode la articole diferite e raportat ca problemă', () => {
  const rows = ROWS.slice(0, 4).concat([['9Z999999 CC', 'Alt produs', 'L', '8050872345671', 1]]);
  const idx = Core.buildIndex(rows, Core.guessColumns(ROWS));
  assert.strictEqual(idx.conflicts.length, 1);
  assert.strictEqual(idx.conflicts[0].code, '8050872345671');
  assert.deepStrictEqual([...idx.conflicts[0].articles], ['7X000345 AF11988', '9Z999999 CC']);
});

test('găsește codurile, inclusiv codurile lungi cu sufix intern', () => {
  const idx = Core.buildIndex(ROWS, Core.guessColumns(ROWS));
  assert.strictEqual(Core.lookupCode(idx, '8050872345671').size, 'S');
  assert.strictEqual(Core.lookupCode(idx, '805087234567100012345678').size, 'S');
  assert.strictEqual(Core.lookupCode(idx, '1234567890123'), null);
});

test('semnalează codurile trunchiate de Excel', () => {
  const rows = [['A1B2C3', 'x', 'M', 8050870000000, 1]];
  const idx = Core.buildIndex(rows, { article: 0, name: 1, size: 2, barcode: 3, qty: 4, headerRows: 0 });
  assert.strictEqual(Core.invalidCodes(idx).length, 1);
  const good = Core.buildIndex(ROWS, Core.guessColumns(ROWS));
  assert.strictEqual(Core.invalidCodes(good).length, 0);
});

test('potrivește textul de pe etichetă, inclusiv cu greșeli OCR', () => {
  const idx = Core.buildIndex(ROWS, Core.guessColumns(ROWS));
  assert.strictEqual(Core.matchArticleText(idx, ['7X000345', 'AF11988']), '7X000345AF11988');
  assert.strictEqual(Core.matchArticleText(idx, ['7XOOO345', 'AFII988']), '7X000345AF11988');
  assert.strictEqual(Core.matchArticleText(idx, ['nimic']), null);
});

test('raportul nu numără peste cantitatea din document', () => {
  const idx = Core.buildIndex(ROWS, Core.guessColumns(ROWS));
  const rep = Core.report(idx, new Map([['8050872345671', 5], ['8050872345688', 1]]));
  const a = rep.find(r => r.articleKey === '7X000345AF11988');
  assert.strictEqual(a.expected, 3);
  assert.strictEqual(a.found, 3);
});

test('canTake oprește bifarea peste cantitate', () => {
  const idx = Core.buildIndex(ROWS, Core.guessColumns(ROWS));
  const item = idx.byCode.get('8050872345671');
  assert.strictEqual(Core.canTake(new Map(), item), true);
  assert.strictEqual(Core.canTake(new Map([[item.code, 1]]), item), true);
  assert.strictEqual(Core.canTake(new Map([[item.code, 2]]), item), false);
});

test('aceeași cutie citită de două ori în poză apare o singură dată', () => {
  const idx = Core.buildIndex(ROWS, Core.guessColumns(ROWS));
  const dets = Core.dedupeDetections([
    { code: '8050872345671', box: { x: 0, y: 0, w: 100, h: 30 } },
    { code: '8050872345671', box: { x: 10, y: 5, w: 100, h: 30 } },
    { code: '8050872345671', box: { x: 900, y: 900, w: 100, h: 30 } },
    { code: '1234567890128', box: { x: 400, y: 400, w: 100, h: 30 } },
  ], idx);
  assert.strictEqual(dets.length, 3);
  assert.strictEqual(dets.filter(d => d.status === 'ok').length, 2);
  assert.strictEqual(dets.filter(d => d.status === 'unknown').length, 1);
});

test('mărimile US EA7 se transformă în EU', () => {
  assert.strictEqual(Core.convertSize('9', 'ea7-us'), '42.5');
  assert.strictEqual(Core.convertSize('10,5', 'ea7-us'), '44.5');
  assert.strictEqual(Core.convertSize('42 2/3', 'eu'), '42.5');
  assert.strictEqual(Core.convertSize('42 1/3', 'eu'), '42');
  assert.strictEqual(Core.convertSize('M', 'eu'), 'M');
});

test('exportul EA7 e recunoscut, cu articol compus', () => {
  const rows = [
    ['Style', 'Fabric', 'Color', 'GTIN', 'Size', 'Delivery Quantity', 'Article Description'],
    ['X8X001', 'XCC51', 'A120', '8050872345671', '9', 2, 'Sneaker'],
  ];
  const g = Core.guessColumns(rows);
  assert.strictEqual(g.sizeScheme, 'ea7-us');
  const idx = Core.buildIndex(rows, g);
  assert.strictEqual(idx.items[0].article, 'X8X001-XCC51-A120');
  assert.strictEqual(idx.items[0].size, '42.5');
  assert.strictEqual(idx.items[0].qty, 2);
});
