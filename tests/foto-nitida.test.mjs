import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fotoNitida } from '../src/lib/foto-nitida.ts';

const P = 'https://revistaterraonline.com/wp-content/uploads/2023/12/';
const set = `${P}a-225x300.jpg 225w, ${P}a-768x1024.jpg 768w, ${P}a.jpg 1536w`;

test('a miniatura de uma foto antiga é trocada pela medida que chega para o texto', () => {
  assert.equal(fotoNitida(`${P}a-225x300.jpg`, set), `${P}a-768x1024.jpg`);
  assert.equal(fotoNitida(`${P}a-225x300.jpg`, `${P}a-225x300.jpg 225w, ${P}b.jpg 500w`), `${P}b.jpg`);
});

test('nunca troca por uma menor nem por um endereço fora da pasta de fotos', () => {
  assert.equal(fotoNitida(`${P}a.jpg`, set), `${P}a.jpg`);
  assert.equal(fotoNitida(`${P}x.jpg`, set), `${P}x.jpg`);
  assert.equal(fotoNitida(`${P}a-225x300.jpg`, `${P}a-225x300.jpg 225w, https://outro.mz/g.jpg 900w`), `${P}a-225x300.jpg`);
  assert.equal(fotoNitida(`${P}a.jpg`), `${P}a.jpg`);
});
