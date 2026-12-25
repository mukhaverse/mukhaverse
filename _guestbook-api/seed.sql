-- SAMPLE notes for your own computer only: nobody wrote these. Safe to run again.
DELETE FROM notes WHERE key LIKE 'seed-%';
INSERT INTO notes (id, key, c, n, t, at, status) VALUES
  ('seed-01', 'seed-01', 47, 'tea, no sugar', 'Good luck with finals.', '2026-12-01T08:00:00.000Z', 'live'),
  ('seed-02', 'seed-02', 5, 'just passing', 'Someone sent me a link with no explanation, so I scrolled all the way down to find one. Now I am at the bottom and I have a character.', '2026-12-02T09:10:00.000Z', 'live'),
  ('seed-03', 'seed-03', 18, '221B', 'I know what the number is from. I will say nothing.', '2026-12-03T10:20:00.000Z', 'live'),
  ('seed-04', 'seed-04', 6, 'قهوة سادة', 'وصلت لآخر الصفحة، وما زلت أبحث عن الآس الناقص', '2026-12-04T11:30:00.000Z', 'live'),
  ('seed-05', 'seed-05', 9, '', 'Hi.', '2026-12-05T12:40:00.000Z', 'live'),
  ('seed-06', 'seed-06', 27, 'straw hat', 'I picked this one for the hat.', '2026-12-06T13:50:00.000Z', 'live'),
  ('seed-07', 'seed-07', 32, 'dice roller', 'Rolled the dice four times before I noticed they open the résumé.', '2026-12-07T15:00:00.000Z', 'waiting'),
  ('seed-08', 'seed-08', 43, 'زائر', 'السلام عليكم 👋', '2026-12-08T16:10:00.000Z', 'waiting'),
  ('seed-09', 'seed-09', 20, 'row 3, seat 12', 'Was here.', '2026-12-09T17:20:00.000Z', 'hidden');
