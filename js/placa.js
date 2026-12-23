// Desenha a placa de papel kraft: a mesma imagem serve para a tela, para baixar e para enviar.
import qrcode from '../vendor/qrcode-generator.mjs';

const KRAFT = '#D4B28C';
const TINTA = '#0B0A08';
export const LARGURA = 1080;
export const ALTURA = 1440;
const MARGEM = 96;
const LADO_QR = LARGURA - MARGEM * 2;
const TOPO_QR = 236;

const MARCA = [
  new Path2D('M467 808H620C700 808 750 860 750 930C750 975 728 1005 690 1023L755 1125H683L583 972H620C660 972 680 950 680 920C680 888 660 869 620 869H560C572 895 578 925 578 966Z'),
  new Path2D('M466 895L571 1046L537 1042V1125H466Z'),
];

export function matrizQr(texto) {
  const qr = qrcode(0, 'M');
  qr.addData(texto, 'Byte');
  qr.make();
  return qr;
}

/** progresso vai de 0 a 1: as colunas do QR caem até o lugar, como a chuva do fundo. */
export function desenharPlaca(canvas, { qr, nome, valor }, progresso = 1) {
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = KRAFT;
  ctx.fillRect(0, 0, LARGURA, ALTURA);
  ctx.fillStyle = TINTA;
  ctx.textBaseline = 'alphabetic';

  ctx.save();
  ctx.translate(MARGEM, 84);
  ctx.scale(0.3, 0.3);
  ctx.translate(-466, -808);
  MARCA.forEach((p) => ctx.fill(p));
  ctx.restore();
  ctx.font = '700 52px "Space Grotesk", sans-serif';
  ctx.fillText('Pague com Pix', MARGEM + 116, 150);

  const n = qr.getModuleCount();
  const modulo = Math.floor(LADO_QR / n);
  const inicio = MARGEM + Math.floor((LADO_QR - modulo * n) / 2);
  for (let c = 0; c < n; c++) {
    const atraso = ((c * 7) % n) / n; // cada coluna chega em um momento
    const linhas = Math.ceil(n * Math.min(1, Math.max(0, progresso * 2 - atraso)));
    for (let l = 0; l < linhas; l++) {
      if (qr.isDark(l, c)) ctx.fillRect(inicio + c * modulo, TOPO_QR + l * modulo, modulo, modulo);
    }
  }

  escrever(ctx, valor || 'Valor livre', 1250, 100, 700);
  escrever(ctx, nome, 1330, 44, 400);
}

function escrever(ctx, texto, y, tamanho, peso) {
  do {
    ctx.font = `${peso} ${tamanho}px "Space Grotesk", sans-serif`;
    tamanho -= 2;
  } while (ctx.measureText(texto).width > LADO_QR && tamanho > 24);
  ctx.fillText(texto, MARGEM, y);
}
