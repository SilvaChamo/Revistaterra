import test from 'node:test';
import assert from 'node:assert/strict';

const { applyExtras, recorteValido, comDestaque, lembrarEstados, lembrarPublicacao, horaNaFila } = await import('../src/lib/news-extras.ts');

const rect = { x: 10, y: 0, width: 200, height: 100 };

test('o recorte só se guarda com foto original e área válidas', () => {
  assert.deepEqual(recorteValido({ original: '/a.jpg', rect }, '/b.jpg'), { url: '/b.jpg', original: '/a.jpg', rect });
  assert.equal(recorteValido(null, '/b.jpg'), null);
  assert.equal(recorteValido({ original: 'blob:x', rect }, '/b.jpg'), null);
  assert.equal(recorteValido({ original: 'javascript:alert(1)', rect }, '/b.jpg'), null);
  assert.equal(recorteValido({ original: '/a.jpg', rect: { ...rect, width: 0 } }, '/b.jpg'), null);
  assert.equal(recorteValido({ original: '/b.jpg', rect }, '/b.jpg'), null);
});

test('o recorte de uma notícia grava-se e apaga-se sem mexer nas outras', () => {
  const r = { url: '/b.jpg', original: '/a.jpg', rect };
  const one = applyExtras({ recortes: { outra: r } }, 'n1', { recorte: r });
  assert.deepEqual(Object.keys(one.recortes), ['outra', 'n1']);
  assert.deepEqual(Object.keys(applyExtras(one, 'n1', { recorte: null }).recortes), ['outra']);
  assert.deepEqual(applyExtras(one, 'n1', {}), one);
});

test('todas as notícias vão ao destaque menos as marcadas «Não destacar»', () => {
  const posts = [{ id: 'a' }, { id: 'b' }];
  assert.deepEqual(comDestaque(posts, null), posts);
  const fora = applyExtras(null, 'a', { destacar: false });
  assert.deepEqual(comDestaque(posts, fora), [{ id: 'b' }]);
  assert.deepEqual(comDestaque(posts, applyExtras(fora, 'a', { destacar: true })), posts);
});

test('o estado de antes do lixo guarda-se e esquece-se depois de restaurar', () => {
  const guardado = lembrarEstados({ semDestaque: ['a'] }, [['n1', 'pending'], ['n2', 'Draft']]);
  assert.deepEqual(guardado, { semDestaque: ['a'], antesDoLixo: { n1: 'pending', n2: 'Draft' } });
  assert.deepEqual(lembrarEstados(guardado, [['n1', null]]).antesDoLixo, { n2: 'Draft' });
});

test('uma pendente aprovada conta para a newsletter pela hora da publicação, e só da primeira vez', () => {
  const um = lembrarPublicacao(null, ['a'], '2026-12-02T10:00:00Z');
  assert.equal(lembrarPublicacao(um, ['a'], '2026-12-05T10:00:00Z').publicadaEm.a, '2026-12-02T10:00:00Z');
  assert.equal(horaNaFila('2026-11-28T08:00:00Z', um.publicadaEm.a), Date.parse('2026-12-02T10:00:00Z'));
  assert.equal(horaNaFila('2026-11-28T08:00:00Z'), Date.parse('2026-11-28T08:00:00Z'));
});
