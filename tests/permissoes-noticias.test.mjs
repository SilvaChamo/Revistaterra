import test from 'node:test';
import assert from 'node:assert/strict';

const { canEditNews } = await import('../src/lib/permissions.ts');

test('o contribuidor edita só as suas notícias por publicar', () => {
  for (const status of ['Draft', 'pending']) assert.equal(canEditNews('contribuidor', 'u1', { author_id: 'u1', status }), true);
  for (const status of ['published', 'Archived', 'Trash', null]) assert.equal(canEditNews('contribuidor', 'u1', { author_id: 'u1', status }), false);
  assert.equal(canEditNews('contribuidor', 'u1', { author_id: 'u2', status: 'pending' }), false);
  assert.equal(canEditNews('contribuidor', 'u1', { author_id: null, status: 'pending' }), false);
  assert.equal(canEditNews('contribuidor', 'u1', null), false);
  assert.equal(canEditNews('guest', 'u1', { author_id: 'u1', status: 'pending' }), false);
});

test('quem edita artigos edita qualquer um', () => {
  for (const role of ['admin', 'editor']) assert.equal(canEditNews(role, 'u1', { author_id: 'u2', status: 'published' }), true);
});
