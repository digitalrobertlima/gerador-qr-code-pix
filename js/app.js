import { lerChave, limparTexto, maxMensagem, montarPix } from './pix.js';
import { desenharPlaca, matrizQr } from './placa.js';
import { iniciarChuva } from './chuva.js';

const GUARDADO = 'rdesk-pix:recebedor';
const TIPOS = { cpf: 'CPF', cnpj: 'CNPJ', celular: 'Celular', email: 'E-mail', aleatoria: 'Chave aleatória' };
const $ = (id) => document.getElementById(id);
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

let recebedor = null;
let codigo = '';
let animacao = 0;

// ---------- memória do aparelho (só quando a pessoa marca a opção) ----------
const memoria = {
  ler() {
    try {
      const r = JSON.parse(localStorage.getItem(GUARDADO));
      return r && r.chave && r.nome && r.cidade && TIPOS[r.tipo] ? r : null;
    } catch { return null; }
  },
  guardar(r) { try { localStorage.setItem(GUARDADO, JSON.stringify(r)); } catch { /* navegação privada */ } },
  apagar() { try { localStorage.removeItem(GUARDADO); } catch { /* navegação privada */ } },
};

// ---------- passo 1: quem recebe ----------
function mostrarErro(campo, texto) {
  $(`erro-${campo}`).textContent = texto;
  $(campo).setAttribute('aria-invalid', String(Boolean(texto)));
}

function tipoEscolhido() {
  return document.querySelector('input[name="tipo"]:checked')?.value;
}

function conferirChave() {
  const leituras = lerChave($('chave').value);
  const duvida = leituras.length > 1;
  $('duvida').hidden = !duvida;
  if (!duvida) document.querySelectorAll('input[name="tipo"]').forEach((r) => { r.checked = false; });
  $('tipo-lido').textContent = leituras.length === 1 ? `Reconhecido: ${TIPOS[leituras[0].tipo]}` : '';
  return leituras;
}

$('chave').addEventListener('input', () => { mostrarErro('chave', ''); conferirChave(); });
$('duvida').addEventListener('change', () => mostrarErro('chave', ''));
$('nome').addEventListener('input', () => mostrarErro('nome', ''));
$('cidade').addEventListener('input', () => mostrarErro('cidade', ''));

$('form-recebedor').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const leituras = conferirChave();
  const leitura = leituras.length > 1 ? leituras.find((l) => l.tipo === tipoEscolhido()) : leituras[0];
  const nome = limparTexto($('nome').value) ? $('nome').value.trim() : '';
  const cidade = limparTexto($('cidade').value) ? $('cidade').value.trim() : '';

  let erroChave = '';
  if (!$('chave').value.trim()) erroChave = 'Digite a sua chave Pix.';
  else if (leituras.length > 1 && !leitura) erroChave = 'Escolha se esse número é celular ou CPF.';
  else if (!leitura) erroChave = 'Essa chave não parece certa. Confira os números; celular precisa do DDD.';
  mostrarErro('chave', erroChave);
  mostrarErro('nome', nome ? '' : 'Digite o nome de quem recebe.');
  mostrarErro('cidade', cidade ? '' : 'Digite a cidade de quem recebe.');

  const comErro = document.querySelector('#form-recebedor [aria-invalid="true"]');
  if (comErro) return comErro.focus();

  recebedor = { chave: leitura.valor, tipo: leitura.tipo, nome, cidade };
  if ($('lembrar').checked) memoria.guardar(recebedor);
  else memoria.apagar();
  abrirCobranca({ focar: true });
});

// ---------- passo 2: quanto ----------
function abrirCobranca({ focar = false } = {}) {
  $('passo-recebedor').hidden = true;
  $('passo-cobranca').hidden = false;
  $('placa-vazia').hidden = true;
  $('placa').hidden = false;
  $('resumo-nome').textContent = recebedor.nome;
  $('resumo-chave').textContent = `${TIPOS[recebedor.tipo]}: ${recebedor.chave}`;
  const limite = maxMensagem(recebedor.chave);
  $('mensagem').maxLength = limite;
  $('campo-mensagem').hidden = limite < 5;
  if (limite < 5) $('mensagem').value = '';
  $('mensagem').value = $('mensagem').value.slice(0, limite);
  atualizar({ animar: true });
  if (focar) { scrollTo(0, 0); $('valor').focus({ preventScroll: true }); }
}

$('trocar').addEventListener('click', () => {
  $('passo-cobranca').hidden = true;
  $('passo-recebedor').hidden = false;
  $('placa').hidden = true;
  $('placa-vazia').hidden = false;
  $('chave').value = recebedor.chave;
  $('nome').value = recebedor.nome;
  $('cidade').value = recebedor.cidade;
  $('lembrar').checked = Boolean(memoria.ler());
  // A chave guardada do celular já vem com +55, então só o CPF pode gerar dúvida aqui.
  conferirChave();
  const opcao = document.querySelector(`input[name="tipo"][value="${recebedor.tipo}"]`);
  if (opcao && !$('duvida').hidden) opcao.checked = true;
  $('chave').focus();
});

const centavosDigitados = () => Number($('valor').value.replace(/\D/g, '').slice(0, 9));

// O valor entra pelos centavos, como nos aplicativos de banco: 1250 vira R$ 12,50.
$('valor').addEventListener('input', () => {
  const centavos = centavosDigitados();
  $('valor').value = centavos ? reais.format(centavos / 100) : '';
  atualizar();
});
$('mensagem').addEventListener('input', () => atualizar());

function atualizar({ animar = false } = {}) {
  const centavos = centavosDigitados();
  codigo = montarPix({ ...recebedor, centavos, mensagem: $('mensagem').value });
  $('codigo').textContent = codigo;
  const valor = centavos ? reais.format(centavos / 100) : '';
  const dados = { qr: matrizQr(codigo), nome: recebedor.nome, valor };
  $('placa').setAttribute('aria-label', `QR Code Pix para ${recebedor.nome}, ${valor || 'valor livre'}`);

  cancelAnimationFrame(animacao);
  if (!animar || matchMedia('(prefers-reduced-motion: reduce)').matches) return desenharPlaca($('placa'), dados);
  const inicio = performance.now();
  const quadro = (agora) => {
    const p = Math.min(1, Math.max(0, (agora - inicio) / 700));
    desenharPlaca($('placa'), dados, p);
    if (p < 1) animacao = requestAnimationFrame(quadro);
  };
  animacao = requestAnimationFrame(quadro);
}

// ---------- copiar, baixar, enviar ----------
let relogio;
function avisar(texto) {
  $('aviso').textContent = texto;
  clearTimeout(relogio);
  relogio = setTimeout(() => { $('aviso').textContent = ''; }, 4000);
}

$('copiar').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(codigo);
    avisar('Código Pix copiado.');
  } catch {
    const selecao = getSelection();
    selecao.selectAllChildren($('codigo'));
    $('ver-codigo').open = true;
    avisar('Não deu para copiar sozinho. O código está selecionado: toque nele e copie.');
  }
});

function imagemDaPlaca() {
  cancelAnimationFrame(animacao);
  const canvas = document.createElement('canvas');
  const centavos = centavosDigitados();
  desenharPlaca(canvas, {
    qr: matrizQr(codigo), nome: recebedor.nome, valor: centavos ? reais.format(centavos / 100) : '',
  });
  atualizar();
  return new Promise((ok, falhou) => {
    canvas.toBlob((b) => (b ? ok(new File([b], 'pix.png', { type: 'image/png' })) : falhou(new Error('imagem'))), 'image/png');
  });
}

$('baixar').addEventListener('click', async () => {
  try {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await imagemDaPlaca());
    link.download = 'pix.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    avisar('Imagem baixada.');
  } catch {
    avisar('Não deu para criar a imagem. Tire um print da placa.');
  }
});

const podeEnviar = navigator.canShare?.({ files: [new File([''], 'pix.png', { type: 'image/png' })] });
$('enviar').hidden = !podeEnviar;
$('enviar').addEventListener('click', async () => {
  try {
    await navigator.share({ files: [await imagemDaPlaca()], text: codigo });
  } catch (erro) {
    if (erro.name !== 'AbortError') avisar('Não deu para abrir o envio. Use Copiar código.');
  }
});

// ---------- início ----------
iniciarChuva($('chuva'));
await Promise.allSettled([document.fonts.load('700 52px "Space Grotesk"'), document.fonts.load('400 44px "Space Grotesk"')]);
recebedor = memoria.ler();
if (recebedor) abrirCobranca();
