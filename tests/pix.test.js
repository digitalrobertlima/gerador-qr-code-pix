import test from 'node:test';
import assert from 'node:assert/strict';
import { cnpjValido, cpfValido, crc16, lerChave, limparTexto, maxMensagem, montarPix } from '../js/pix.js';

// Lê os campos do código de volta, para conferir o que o banco enxergaria.
function ler(codigo) {
  const campos = {};
  for (let i = 0; i < codigo.length;) {
    const tamanho = Number(codigo.slice(i + 2, i + 4));
    campos[codigo.slice(i, i + 2)] = codigo.slice(i + 4, i + 4 + tamanho);
    i += 4 + tamanho;
  }
  return campos;
}

test('crc16 bate com o valor de referência do CCITT-FALSE', () => {
  assert.equal(crc16('123456789'), '29B1');
});

test('reproduz o exemplo do manual do Banco Central', () => {
  const codigo = montarPix({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA' });
  const manual = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';
  // O manual usa o nome em minúsculas; aqui ele sai em maiúsculas, e por isso o CRC muda.
  assert.equal(codigo.slice(0, -4).toUpperCase(), manual.slice(0, -4).toUpperCase());
  assert.equal(crc16(manual.slice(0, -4)), '1D3D');
});

test('valor vai com ponto e duas casas; sem valor o campo não existe', () => {
  const base = { chave: 'a@b.com', nome: 'Ana', cidade: 'BH' };
  assert.equal(ler(montarPix({ ...base, centavos: 1250 }))['54'], '12.50');
  assert.equal(ler(montarPix({ ...base, centavos: 1 }))['54'], '0.01');
  assert.equal(ler(montarPix({ ...base, centavos: 999999999 }))['54'], '9999999.99');
  assert.equal(ler(montarPix(base))['54'], undefined);
});

test('tira acentos e respeita os limites de tamanho', () => {
  const c = ler(montarPix({ chave: 'a@b.com', nome: 'João Conceição da Silva Sauro Júnior', cidade: 'São José do Rio Preto' }));
  assert.equal(c['59'], 'JOAO CONCEICAO DA SILVA S');
  assert.equal(c['60'], 'SAO JOSE DO RIO');
  assert.equal(limparTexto('  Pão  🐇 de queijo '), 'Pao de queijo');
});

test('chave e mensagem nunca passam de 99 letras no campo 26', () => {
  for (const chave of ['a@b.com', `${'x'.repeat(65)}@empresa.com`, '123e4567-e12b-12d1-a456-426655440000']) {
    const c = ler(montarPix({ chave, nome: 'A', cidade: 'B', mensagem: 'm'.repeat(200) }));
    assert.ok(c['26'].length <= 99);
    assert.equal(ler(c['26'])['01'], chave);
    assert.equal((ler(c['26'])['02'] ?? '').length, maxMensagem(chave));
  }
});

test('recusa dados que faltam', () => {
  assert.throws(() => montarPix({ chave: 'a@b.com', nome: '🐇', cidade: 'BH' }));
  assert.throws(() => montarPix({ chave: 'a@b.com', nome: 'A', cidade: 'BH', centavos: 1.5 }));
});

test('reconhece cada tipo de chave', () => {
  assert.deepEqual(lerChave('(31) 98765-4321'), [{ tipo: 'celular', valor: '+5531987654321' }]);
  assert.deepEqual(lerChave('+55 31 98765-4321'), [{ tipo: 'celular', valor: '+5531987654321' }]);
  assert.deepEqual(lerChave('529.982.247-25'), [{ tipo: 'cpf', valor: '52998224725' }]);
  assert.deepEqual(lerChave('11.222.333/0001-81'), [{ tipo: 'cnpj', valor: '11222333000181' }]);
  assert.deepEqual(lerChave('12.ABC.345/01DE-35'), [{ tipo: 'cnpj', valor: '12ABC34501DE35' }]);
  assert.deepEqual(lerChave(' Ana@Exemplo.com '), [{ tipo: 'email', valor: 'ana@exemplo.com' }]);
  assert.equal(lerChave('123E4567-E12B-12D1-A456-426655440000')[0].valor, '123e4567-e12b-12d1-a456-426655440000');
});

test('recusa chaves erradas', () => {
  for (const ruim of ['', '123', '529.982.247-24', '111.111.111-11', '987654321', 'ana@', 'texto', '(20) 98765-4321', '11222333000182']) {
    assert.deepEqual(lerChave(ruim), [], ruim);
  }
});

test('avisa quando 11 números servem para CPF e para celular', () => {
  let numero;
  for (let n = 0; !numero; n++) {
    const tentativa = `319${String(n).padStart(8, '0')}`;
    if (cpfValido(tentativa)) numero = tentativa;
  }
  assert.deepEqual(lerChave(numero).map((l) => l.tipo), ['cpf', 'celular']);
  assert.deepEqual(lerChave(`(31) ${numero.slice(2)}`).map((l) => l.tipo), ['celular']);
  assert.ok(!cnpjValido(numero));
});
