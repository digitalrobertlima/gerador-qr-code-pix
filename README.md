# RDESK Pix

Gera o QR Code Pix e o código copia e cola direto no navegador, no celular ou no computador.

**No ar:** https://digitalrobertlima.github.io/rdesk-pix/

1. Digite a chave Pix, o nome e a cidade de quem recebe. A página reconhece sozinha se a chave é celular, CPF, CNPJ, e-mail ou aleatória.
2. Digite o valor, ou deixe vazio para quem paga escolher.
3. Copie o código, baixe a placa em imagem ou envie pelo celular.

## Privacidade

Não há servidor, cadastro nem rastreador. A política de segurança da página (`connect-src 'none'`) impede que os scripts enviem dados para fora. A chave só fica guardada no aparelho se a pessoa marcar "Lembrar neste aparelho".

## O que tem por dentro

HTML, CSS e JavaScript puros, sem etapa de build.

| Arquivo | Função |
| --- | --- |
| `js/pix.js` | Valida a chave e monta o BR Code estático (campos EMV e CRC16) |
| `js/placa.js` | Desenha a placa com o QR Code |
| `js/chuva.js` | Fundo animado, desligado para quem pede menos movimento |
| `js/app.js` | Liga a tela às outras partes |

## Rodar e testar

```
npm start   # abre em http://localhost:8000 (precisa do Python 3)
npm test    # precisa do Node 20 ou mais novo
```

Os testes conferem o código contra o exemplo do manual do Banco Central, os limites de tamanho e cada tipo de chave.

## Limites

É um Pix estático: a página não sabe se o pagamento caiu. Confirme sempre no aplicativo do banco.

## Licença

MIT. O QR Code usa a [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), de Kazuhiko Arase (MIT). As fontes Space Grotesk e JetBrains Mono usam a licença OFL, incluída em `fonts/`.
