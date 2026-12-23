// Monta o "Pix copia e cola" (BR Code estático) sem depender da tela.
// Referência: Manual de Padrões para Iniciação do Pix, Banco Central do Brasil.

export const MAX_NOME = 25;
export const MAX_CIDADE = 15;
const MAX_CONTA = 99; // tamanho máximo do campo 26, que guarda a chave e a mensagem
const GUI = 'br.gov.bcb.pix';

const DDDS = new Set((
  '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 ' +
  '51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 ' +
  '91 92 93 94 95 96 97 98 99'
).split(' '));

/** Tira acentos e tudo o que não é ASCII visível: alguns bancos recusam o código com eles. */
export function limparTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  const digito = (n) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10;
  };
  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

/** Aceita também o CNPJ com letras, emitido pela Receita desde julho de 2026. */
export function cnpjValido(cnpj) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) return false;
  const digito = (n) => {
    let soma = 0;
    let peso = 2;
    for (let i = n - 1; i >= 0; i--) {
      soma += (cnpj.charCodeAt(i) - 48) * peso;
      peso = peso === 9 ? 2 : peso + 1;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(12) === Number(cnpj[12]) && digito(13) === Number(cnpj[13]);
}

const celularValido = (n) => /^\d{11}$/.test(n) && DDDS.has(n.slice(0, 2)) && n[2] === '9';

/**
 * Descobre de que tipo é a chave digitada.
 * Devolve as leituras possíveis: nenhuma (inválida), uma, ou duas quando
 * 11 números servem tanto para um CPF quanto para um celular.
 */
export function lerChave(entrada) {
  const texto = String(entrada ?? '').trim();
  if (!texto) return [];

  if (texto.includes('@')) {
    const email = texto.toLowerCase();
    const ok = email.length <= 77 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email);
    return ok ? [{ tipo: 'email', valor: email }] : [];
  }

  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(texto)) {
    return [{ tipo: 'aleatoria', valor: texto.toLowerCase() }];
  }

  const cnpj = texto.replace(/[.\-/\s]/g, '').toUpperCase();
  if (cnpjValido(cnpj)) return [{ tipo: 'cnpj', valor: cnpj }];

  if (!/^[\d\s()+.\-]+$/.test(texto)) return [];
  const numeros = texto.replace(/\D/g, '');

  if (numeros.length === 13 && numeros.startsWith('55') && celularValido(numeros.slice(2))) {
    return [{ tipo: 'celular', valor: `+${numeros}` }];
  }

  const leituras = [];
  const escritoComoCpf = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(texto);
  const escritoComoCelular = texto.includes('(');
  if (cpfValido(numeros) && !escritoComoCelular) leituras.push({ tipo: 'cpf', valor: numeros });
  if (celularValido(numeros) && !escritoComoCpf) leituras.push({ tipo: 'celular', valor: `+55${numeros}` });
  return leituras;
}

/** CRC16-CCITT (início 0xFFFF, polinômio 0x1021), o verificador do fim do código. */
export function crc16(texto) {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const campo = (id, valor) => id + String(valor.length).padStart(2, '0') + valor;

/** Quantas letras a mensagem pode ter: ela divide o espaço com a chave. */
export function maxMensagem(chave) {
  return Math.max(0, MAX_CONTA - campo('00', GUI).length - campo('01', chave).length - 4);
}

/**
 * @param {object} dados
 * @param {string} dados.chave    chave já normalizada por lerChave()
 * @param {string} dados.nome
 * @param {string} dados.cidade
 * @param {number} [dados.centavos] sem valor, quem paga digita quanto
 * @param {string} [dados.mensagem]
 */
export function montarPix({ chave, nome, cidade, centavos = 0, mensagem = '' }) {
  const nomeLimpo = limparTexto(nome).toUpperCase().slice(0, MAX_NOME).trim();
  const cidadeLimpa = limparTexto(cidade).toUpperCase().slice(0, MAX_CIDADE).trim();
  if (!chave || !nomeLimpo || !cidadeLimpa) throw new Error('Faltam chave, nome ou cidade.');
  if (!Number.isInteger(centavos) || centavos < 0) throw new Error('Valor inválido.');

  const recado = limparTexto(mensagem).slice(0, maxMensagem(chave)).trim();
  const conta = campo('00', GUI) + campo('01', chave) + (recado ? campo('02', recado) : '');

  const semCrc =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    (centavos ? campo('54', (centavos / 100).toFixed(2)) : '') +
    campo('58', 'BR') +
    campo('59', nomeLimpo) +
    campo('60', cidadeLimpa) +
    campo('62', campo('05', '***')) +
    '6304';
  return semCrc + crc16(semCrc);
}
