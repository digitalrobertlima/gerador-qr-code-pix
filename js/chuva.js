// Chuva Matrix do site da RDESK, bem discreta. Para quando a aba está escondida
// ou quando a pessoa pediu menos movimento no aparelho.
const LETRAS = 'アカサタナハマヤラワ0123456789PIX';
const PASSO = 18;

export function iniciarChuva(canvas) {
  const ctx = canvas.getContext('2d');
  const parado = matchMedia('(prefers-reduced-motion: reduce)');
  let gotas = [];
  let largura = 0;

  function ajustar() {
    // No celular a barra do navegador muda a altura o tempo todo; só recomeça se a largura mudar.
    if (innerWidth === largura && innerHeight <= canvas.height) return;
    largura = canvas.width = innerWidth;
    canvas.height = innerHeight;
    gotas = Array.from({ length: Math.ceil(largura / PASSO) }, () => Math.random() * -60);
    if (parado.matches) for (let i = 0; i < 90; i++) passo();
  }

  function passo() {
    ctx.fillStyle = 'rgba(3, 3, 4, 0.07)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#00FF41';
    ctx.font = `${PASSO - 4}px monospace`;
    gotas.forEach((y, i) => {
      ctx.fillText(LETRAS[Math.floor(Math.random() * LETRAS.length)], i * PASSO, y * PASSO);
      gotas[i] = y * PASSO > canvas.height && Math.random() > 0.97 ? 0 : y + 1;
    });
  }

  ajustar();
  addEventListener('resize', ajustar);
  setInterval(() => {
    if (!document.hidden && !parado.matches) passo();
  }, 70);
}
