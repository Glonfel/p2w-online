# P2W Online

Jogo meme: um RPG online onde os monstros não dão EXP nem drop. Tudo vem da Loja de Cash,
e dá pra banir qualquer jogador pagando o GM. O cash é de graça: a janela de recarga só
simula uma compra (cartão da mãe, Pix do vovô, um rim...). Nenhuma tela pede dados e nenhum
dinheiro de verdade existe no jogo.

**Jogue:** https://p2w-online.onrender.com (se ninguém jogou nos últimos 15 min, a primeira abertura leva ~1 min).

- Login só com nome: sem senha, sem e-mail. O navegador guarda um código secreto que reserva o nome.
- Criação de personagem: cabeça, corpo, pés, cor de cada parte, pele e acessório.
- Mundo compartilhado: todo mundo no mesmo mapa, chat, ranking de quem gastou mais.
- Bots fingem ser jogadores, recarregam, reclamam e zoam quem é banido.
- A Baleia (xX_Baleia_Xx) se vinga de quem bane demais e compete pelo topo do ranking.
- Banido fica 3 minutos fora ou paga o recurso de 5.000 Cash. Sair do jogo não limpa o ban.

## Rodar no PC

Precisa só do Node 18 ou mais novo. Não tem dependências.

```powershell
node server.js
```

Abra http://localhost:8080. Outra porta: `node server.js 3000`.

O servidor salva nomes, ranking e bans em `data.json` a cada 30 s e ao fechar.

## Colocar online

O servidor serve as páginas e o WebSocket (`/ws`) na mesma porta, então qualquer lugar que
rode Node serve. Duas opções simples:

**Render (grátis)**, que é onde o jogo está hoje
1. Suba esta pasta pra um repositório público no GitHub.
2. No Render: New → Web Service → aba **Public Git Repository** → URL do repositório.
3. Runtime Node, região Virginia (a mais perto do Brasil), build `npm install`, start `npm start`.
   Marque o plano **Free ($0)**: o padrão do formulário é um plano pago. A porta vem da variável `PORT`, que o Render já define.
4. No plano grátis o servidor dorme depois de uns 15 min sem ninguém e demora ~1 min pra acordar.
   O disco não é permanente: nomes e ranking zeram quando ele reinicia. Pra um meme, tudo bem.
5. Pra atualizar: `git push`, depois no painel do Render **Manual Deploy → Deploy latest commit**.
   Repositório público ligado por URL não tem deploy automático.

**Do seu PC, com túnel**
1. `node server.js`
2. Em outro terminal: `cloudflared tunnel --url http://localhost:8080`
3. Ele mostra um link `https://....trycloudflare.com` pra mandar pros amigos.
   Funciona só enquanto o PC e os dois comandos estiverem ligados, e o link muda a cada vez.

## Sem servidor

Se a página abrir sem conseguir falar com o servidor, o jogo roda sozinho no navegador
(só você e os bots). Pra testar esse modo: http://localhost:8080/?offline

## Arquivos

| Arquivo | O quê |
|---|---|
| `server.js` | Servidor HTTP + WebSocket feito à mão, sem bibliotecas. Roda o mundo a 10 ticks/s. |
| `public/world.js` | O mundo: monstros, bots, chat, bans, ranking. Roda no servidor e, no modo offline, no navegador. |
| `public/game.js` | O cliente: desenho, HUD, loja, recarga, janelas, criação de personagem. |
| `public/style.css` | Visual das janelas e do HUD. |
| `public/assets/` | Sprites, fontes, sons e música (todos CC0). |

Confiança: cada jogador informa a própria posição, dano, nível e gasto. Como o cash é de
graça, trapacear não muda nada. O servidor cuida de monstros, bots, chat, bans e ranking.

Modo de teste: `#dev` no fim do endereço expõe `window.P2WDEV` (estado do jogo e
`step(segundos)` pra avançar a simulação na mão).

## Créditos

- Sprites: Kenney (Tiny Dungeon, Tiny Town), Clint Bellanger (Tiny Creatures). CC0.
- Fontes: Kenney Pixel, Kenney Mini Square. CC0.
- Sons e música: Juhani Junkala. CC0.
- Código, acessórios desenhados em código e a mistura dos visuais: Claude (IA da Anthropic).
