// P2W Online: the client. Draws the world, runs your own character, and holds the
// cash shop, the fake top-up, bans, loot boxes, ranking, achievements and the
// character creator. Your progress lives in this browser (localStorage).
{
'use strict';
const { World, MON, BOUNDS, SPAWN_AT, TILE, MW, MH, makeMap, brl, DEFAULT_LOOK, randomLook, validLook } = window.P2W;
const $ = s => document.querySelector(s);
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => Math.floor(n).toLocaleString('pt-BR');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const MPW = MW * TILE, MPH = MH * TILE;

// ---------------- save ----------------
const KEY = 'p2w-online-v1';
const DEF = () => ({ name: '', token: '', look: DEFAULT_LOOK, lookDone: false, lv: 1, cp: 0, sp: 0, kills: 0, deaths: 0, bans: 0,
  boxes: 0, pity: 0, wishes: 0, recharges: 0, time: 0, own: {}, inv: {}, slots: 48, coupon: false, buffs: { xp: 0, drop: 0 },
  ach: {}, bills: {}, offers: {}, music: true, sfx: true, king: 0 });
let S = DEF();
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && typeof j === 'object') S = Object.assign(DEF(), j); } catch { /* no storage */ }
if (!validLook(S.look)) S.look = DEFAULT_LOOK;
if (!S.token) { const a = new Uint8Array(16); crypto.getRandomValues(a); S.token = [...a].map(b => b.toString(16).padStart(2, '0')).join(''); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } }

// ---------------- game data ----------------
const PKGS = [
  { id: 'p1', name: 'Pacote Troco de Pão', cp: 500, c: 499 },
  { id: 'p2', name: 'Pacote Lanche', cp: 2800, c: 2490, tag: '+12%' },
  { id: 'p3', name: 'Pacote Fim de Semana', cp: 12000, c: 9990, tag: 'MAIS VENDIDO' },
  { id: 'p4', name: 'Pacote Décimo Terceiro', cp: 65000, c: 49990, tag: 'MELHOR VALOR' },
  { id: 'p5', name: 'Pacote Baleia', cp: 350000, c: 249990, tag: 'BALEIA' },
  { id: 'p6', name: 'Pacote Vender a Casa', cp: 8000000, c: 4999990, tag: 'VENDER A CASA' },
];
const METHODS = [
  { id: 'mae', name: 'Cartão de crédito da mãe', sub: 'Ela nem vai perceber.', step: 'Escondendo a fatura da mãe…', bill: 'Fatura do cartão da mãe' },
  { id: 'vovo', name: 'Pix do vovô', sub: 'Ele acha que é pro remédio.', step: 'Explicando pro vovô o que é cash…', bill: 'Pix do vovô' },
  { id: 'boleto', name: 'Boleto', sub: 'Compensa em 3 dias úteis. Aqui é na hora, porque é de mentira.', step: 'Compensando o boleto na marra…', bill: 'Boletos' },
  { id: 'vr', name: 'Vale-refeição', sub: 'Quem precisa almoçar?', step: 'Trocando seu almoço por cash…', bill: 'Almoços trocados' },
  { id: 'rim', name: 'Um rim', sub: 'Você tem dois, né?', step: 'Agendando a cirurgia…', bill: 'Rins vendidos' },
];
const ITEMS = [
  { id: 'lv1', name: 'Pergaminho de Nível', ref: 'd114', price: 500, rep: 1, tag: 'MAIS VENDIDO', desc: '+1 nível na hora. Sem farmar, sem sofrer.' },
  { id: 'lv10', name: 'Pacote +10 Níveis', ref: 'd116', price: 4500, rep: 1, desc: 'Dez níveis com 10% de desconto em cima do preço que a gente inventou.' },
  { id: 'lv100', name: 'Pacote +100 Níveis', ref: 'd128', price: 40000, rep: 1, ann: 1, desc: 'Pra quem tem pressa e um cartão.' },
  { id: 'sword1', name: 'Espada Pay-to-Win', ref: 'd105', price: 3000, desc: 'ATK +60. Afiada como a fatura.' },
  { id: 'vip', name: 'VIP Diamante', ref: 'd56', price: 8000, ann: 1, desc: 'Nome dourado, ATK +20%, anda e bate mais rápido. Libera a Coroa no visual.' },
  { id: 'title', name: 'Título [BALEIA]', ref: 't93', price: 10000, ann: 1, desc: 'Aparece em cima do seu nome. Os F2P vão saber.' },
  { id: 'armor', name: 'Armadura de Ouro Maciço', ref: 'd96', gold: 1, price: 15000, ann: 1, desc: 'DEF +150, HP +300 e um brilho dourado que os F2P invejam.' },
  { id: 'sword2', name: 'Espada do Cartão Black', ref: 'd106', price: 25000, ann: 1, tag: 'P2W', desc: 'ATK +400. Os monstros morrem de vergonha.' },
  { id: 'aura', name: 'Aura de Baleia', ref: 'c89', price: 60000, ann: 1, tag: 'LENDÁRIO', desc: 'Puramente cosmética. Também dá +300% em tudo, mas é cosmética, juramos.' },
  { id: 'xp', name: 'Boost de EXP 1000%', ref: 'd115', price: 2000, rep: 1, desc: '10 minutos de EXP x10. Zero vezes dez é… confia.' },
  { id: 'drop', name: 'Boost de Drop 500%', ref: 'd113', price: 2000, rep: 1, desc: '5x mais chance de drop por 10 minutos. 5 × 0 = …' },
  { id: 'box', name: 'Caixa Misteriosa', ref: 'd89', price: 300, box: 1, desc: 'Pode vir de tudo! (Quase sempre nada.) Lendário garantido em 100 caixas.' },
  { id: 'slot', name: 'Expansão de Inventário', ref: 't107', price: 1500, rep: 1, desc: '+8 espaços pra guardar todos os seus drops. Ah, é.' },
  { id: 'coupon', name: 'Cupom 5% OFF', ref: 't117', price: 1000, rep: 1, desc: '5% de desconto na próxima compra. Custa mais do que economiza.' },
  { id: 'ban', name: 'Banimento Premium', ref: 'd117', price: 0, ban: 1, desc: 'Bana qualquer jogador. Motivo? Você é cliente.' },
  { id: 'win', name: 'Botão de Zerar o Jogo', ref: 't95', price: 9999999, ann: 1, tag: 'FIM', desc: 'Zera o P2W Online na hora. Nada mais justo.' },
];
const LOOT = [ // name, rarity, weight, sprite
  ['Poção Vazia', 0, 55, 'd113'], ['Pedra Bonita', 0, 25, 'c57'], ['Cupom 1% OFF (vencido)', 1, 10, 't117'],
  ['Fragmento de Espada', 2, 6, 'd103'], ['Galinha de Estimação', 3, 3, 'c150'], ['Espada Lendária do Gacha', 4, 1, 'd107'],
];
const RAR = [['Comum', '#b9b9c8'], ['Incomum', '#59d98e'], ['Raro', '#4fa3ff'], ['Épico', '#c06bff'], ['Lendário', '#ffcf3d']];
const ACH = [
  ['kill1', 'Primeiro Sangue (de graça)', 'Mate 1 monstro e ganhe 0 de EXP.'],
  ['kill50', 'Grinder Raiz', '50 monstros, 0 de EXP. Respeito.'],
  ['kill300', 'Viciado em Nada', '300 monstros por absolutamente nada.'],
  ['f2p', 'F2P Teimoso', '100 monstros sem gastar um centavo de mentira.'],
  ['rec1', 'Primeira Recarga', 'O primeiro cash a gente nunca esquece.'],
  ['whale1', 'Baleia Bebê', 'Gaste R$ 500 de mentira.'],
  ['whale2', 'Baleia Adulta', 'Gaste R$ 10.000 de mentira.'],
  ['whale3', 'Megalodonte', 'Gaste R$ 100.000 de mentira.'],
  ['lv50', 'Nível Comprado', 'Chegue ao nível 50 sem ganhar 1 de EXP.'],
  ['ban1', 'Justiça Premium', 'Bana seu primeiro jogador.'],
  ['ban5', 'Dono do Servidor', 'Bana 5 jogadores.'],
  ['banwhale', 'Caçador de Baleias', 'Bana o xX_Baleia_Xx.'],
  ['banned', 'Provou do Próprio Veneno', 'Seja banido.'],
  ['box50', 'Apostador', 'Abra 50 caixas misteriosas.'],
  ['legend', 'Finalmente!', 'Tire a Espada Lendária da caixa.'],
  ['pet', 'Melhor Amiga', 'Ganhe a Galinha de Estimação.'],
  ['die', 'Morreu pra Galinha', 'Morra pela primeira vez.'],
  ['rank1', 'Top 1 do Servidor', 'Fique em 1º no ranking de gastos.'],
  ['king', 'Regicida Inútil', 'Derrote o Rei Galinha. Recompensa: nada.'],
  ['wish', 'Fé no Poço', 'Jogue 10 vezes no Poço dos Desejos.'],
  ['surgery', 'Cirurgia Plástica', 'Pague pra mudar de visual.'],
  ['win', 'Zerou o Jogo', 'Comprou o botão. Ganhou.'],
];
const OFFERS = [
  { at: 5, title: 'Cansou de farmar?', name: 'Pacote Desisti de Farmar', cp: 5000, c: 990, was: 9990 },
  { at: 20, title: 'OFERTA RELÂMPAGO', name: 'Pacote Só Hoje (todo dia)', cp: 30000, c: 4990, was: 49990 },
  { at: 60, title: 'Você parece cansado…', name: 'Pacote Terapia Financeira', cp: 150000, c: 19990, was: 199990 },
  { at: 150, title: 'Última chance (mentira)', name: 'Pacote Eu Desisto', cp: 1000000, c: 99990, was: 999990 },
];
const WISHES = ['Seu desejo foi anotado. Ele não vai se realizar.', 'O poço agradece a doação.', 'Desejo negado: falta VIP.',
  'Tente desejar com mais cash.', 'O poço está em manutenção desde 2009.', 'Você ouviu um eco: "recarrega"…'];
const NPCS = [
  { id: 'shop', n: 'Duende do Cash', ref: 'c9', x: 20 * TILE + 8, y: 12 * TILE + 15 },
  { id: 'gm', n: 'GM Ganancioso', ref: 'c37', x: 27 * TILE + 8, y: 12 * TILE + 15 },
  { id: 'well', n: 'Poço dos Desejos', ref: 't104', x: 20 * TILE + 8, y: 19 * TILE + 15 },
];
const MON_FACES_LEFT = { coelho: 1 };

// ---------------- sprites ----------------
const SHEETS = { d: { src: 'assets/sprites/tiny_dungeon.png', cols: 12, w: 192, h: 176 },
  t: { src: 'assets/sprites/tiny_town.png', cols: 12, w: 192, h: 176 },
  c: { src: 'assets/sprites/tiny_creatures.png', cols: 10, w: 160, h: 288 } };
const loadImages = () => Promise.all(Object.values(SHEETS).map(sh => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => { sh.img = i; ok(); }; i.onerror = no; i.src = sh.src; })));
function ico(ref, px, gold) {
  const sh = SHEETS[ref[0]], i = +ref.slice(1), k = px / 16;
  return `<span class="ico${gold ? ' goldf' : ''}" style="width:${px}px;height:${px}px;background-image:url(${sh.src});background-size:${sh.w * k}px ${sh.h * k}px;background-position:-${(i % sh.cols) * 16 * k}px -${Math.floor(i / sh.cols) * 16 * k}px"></span>`;
}
const cache = new Map();
function tileCanvas(ref) {
  const sh = SHEETS[ref[0]], i = +ref.slice(1), c = document.createElement('canvas'); c.width = c.height = 16;
  c.getContext('2d').drawImage(sh.img, (i % sh.cols) * 16, Math.floor(i / sh.cols) * 16, 16, 16, 0, 0, 16, 16); return c;
}
function spr(ref, tint) {
  const key = ref + (tint || ''); let c = cache.get(key); if (c) return c;
  c = tileCanvas(ref);
  if (tint === 'w') { const g = c.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 16); }
  cache.set(key, c); return c;
}

// Character looks: head, body and feet cut from 12 Tiny Dungeon people (rows 0-9,
// 10-13, 14-15), each recoloured; skin tones swapped; a code-drawn accessory on top.
const CHAR_TILES = [84, 85, 86, 87, 88, 96, 97, 98, 99, 100, 111, 112];
const PART_ROWS = [[0, 9], [10, 13], [14, 15]];
const HUES = [null, 0, 28, 50, 110, 175, 215, 270, 320, 'k', 'w'];
const HUE_NAMES = ['Original', 'Vermelho', 'Laranja', 'Amarelo', 'Verde', 'Ciano', 'Azul', 'Roxo', 'Rosa', 'Preto', 'Branco'];
const SKIN_SRC = { f7c282: 0, e19a65: 1, eaa56c: 2 };
const SKIN_TONES = [['f7c282', 'e19a65', 'eaa56c'], ['ffe0c4', 'f0b896', 'f5c9a6'], ['d9965f', 'b8733f', 'c98552'],
  ['a8693e', '84502c', '96603a'], ['6e4126', '55301b', '623a21'], ['9fd474', '74ab4f', '8bc261']];
const SKIN_NAMES = ['Original', 'Clara', 'Morena', 'Marrom', 'Escura', 'Verde (orc)'];
const KEEP = new Set(['3f2631', '262b44']);
const EXTRA_NAMES = ['Nenhum', 'Óculos escuros', 'Bigode', 'Fone gamer', 'Chapéu de festa', 'Coroa (só VIP)'];
// accessory pixels: [x, y, colour] on the 16x16 sprite
const O = '#3f2631';
const px = (list, col) => list.map(([x, y]) => [x, y, col]);
const range = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
const EXTRAS = [[],
  [...px([...range(7, 5, 7), ...range(7, 9, 11), ...range(8, 5, 7), ...range(8, 9, 11), [8, 7], [4, 7], [12, 7]], '#141018'), [5, 7, '#7d7d96'], [9, 7, '#7d7d96']],
  [...px([...range(9, 6, 10), [5, 10], [11, 10]], '#4a2a1a'), [8, 9, '#2a160c']],
  [...px([...range(1, 5, 11), [4, 2], [12, 2], [3, 3], [13, 3], [3, 4], [13, 4], [3, 5], [13, 5]], '#7a7a96'),
    ...px([[2, 6], [3, 6], [2, 7], [3, 7], [2, 8], [3, 8], [12, 6], [13, 6], [12, 7], [13, 7], [12, 8], [13, 8], [4, 9], [5, 9]], '#3a3a52'),
    [3, 7, '#ff3d8b'], [12, 7, '#ff3d8b'], [6, 9, '#ff3d8b']],
  [[8, 0, '#ffcf3d'], [7, 1, '#ff3d8b'], [8, 1, '#ff3d8b'], [9, 1, '#ff3d8b'], ...px(range(2, 6, 10), '#3bd16f'), ...px(range(3, 6, 10), '#ff3d8b'),
    ...px([[6, 1], [10, 1], [5, 2], [11, 2], [5, 3], [11, 3], [7, 0], [9, 0]], O)],
  [...px([[5, 0], [8, 0], [11, 0], ...range(1, 5, 11), ...range(2, 5, 11)], '#ffcf3d'), ...px(range(3, 5, 11), '#d98a1c'),
    [8, 2, '#e84537'], [6, 2, '#4fa3ff'], [10, 2, '#4fa3ff'], ...px([[4, 1], [12, 1], [4, 2], [12, 2], [4, 3], [12, 3]], O)],
];
const hex6 = (r, g, b) => ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
const unhex = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = 60 * (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4); }
  return [h, s, l];
}
function hsl2rgb(h, s, l) {
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
function recolor(r, g, b, ci) {
  const [h, s, l] = rgb2hsl(r, g, b), t = HUES[ci];
  if (t === 'k') return hsl2rgb(h, 0.12, l * 0.42);
  if (t === 'w') return hsl2rgb(h, 0.06, 0.58 + l * 0.4);
  return hsl2rgb(t, Math.min(1, Math.max(s, 0.45) + 0.1), l);
}
let sheetPx = null;
function parseLook(s) { return (validLook(s) ? s : DEFAULT_LOOK).split('-').map(Number); }
function lookCanvas(look, tint) {
  const key = 'L' + look + (tint || ''); let c = cache.get(key); if (c) return c;
  if (!sheetPx) { const t = document.createElement('canvas'); t.width = 192; t.height = 176; const g = t.getContext('2d');
    g.drawImage(SHEETS.d.img, 0, 0); sheetPx = g.getImageData(0, 0, 192, 176).data; }
  const L = parseLook(look);
  c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'), img = g.createImageData(16, 16), out = img.data;
  for (let p = 0; p < 3; p++) {
    const tile = CHAR_TILES[L[p]], tx = (tile % 12) * 16, ty = Math.floor(tile / 12) * 16, [r0, r1] = PART_ROWS[p];
    for (let y = r0; y <= r1; y++) for (let x = 0; x < 16; x++) {
      const si = ((ty + y) * 192 + tx + x) * 4, di = (y * 16 + x) * 4, a = sheetPx[si + 3];
      if (!a) continue;
      let rgb = [sheetPx[si], sheetPx[si + 1], sheetPx[si + 2]];
      const h = hex6(...rgb);
      if (KEEP.has(h)) { /* outline and eyes stay */ }
      else if (h in SKIN_SRC) rgb = unhex(SKIN_TONES[L[6]][SKIN_SRC[h]]);
      else if (tint === 'g' && p > 0) { const [, , l] = rgb2hsl(...rgb); rgb = hsl2rgb(44, 0.85, 0.25 + l * 0.6); }
      else if (L[3 + p]) rgb = recolor(...rgb, L[3 + p]);
      out[di] = rgb[0]; out[di + 1] = rgb[1]; out[di + 2] = rgb[2]; out[di + 3] = a;
    }
  }
  g.putImageData(img, 0, 0);
  for (const [x, y, col] of EXTRAS[L[7]] || []) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  if (tint === 'w') { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 16); }
  cache.set(key, c); return c;
}
const urlCache = new Map();
function lookImg(look, gold) {
  const k = look + (gold ? 'g' : ''); let u = urlCache.get(k);
  if (!u) { u = lookCanvas(look, gold ? 'g' : null).toDataURL(); urlCache.set(k, u); }
  return `<img class="lookimg" src="${u}" alt="">`;
}

// ---------------- sound ----------------
const SFX = { click: ['ui_click'], hit: ['hit_0', 'hit_1', 'hit_2', 'hit_3', 'hit_4'], kill: ['kill_0', 'kill_1', 'kill_2', 'kill_3'],
  buy: ['coin_buy'], pay: ['coin_payout'], lvl: ['levelup'], deny: ['deny'], zap: ['zap'], ban: ['banish'], alert: ['alert'],
  defeat: ['defeat'], chest: ['chest'], gem: ['gem', 'gem_1', 'gem_2', 'gem_3'], potion: ['potion'], boss: ['boss_spawn'],
  hurt: ['hurt_0', 'hurt_1'], open: ['pause_in'], close: ['pause_out'], roll: ['reroll'], big: ['big_kill'] };
const VOL = { boss: 0.35, defeat: 0.5, hit: 0.35, kill: 0.4, click: 0.45, open: 0.35, close: 0.35, hurt: 0.45 };
let actx = null, music = null;
const bufs = {};
function audioInit() {
  if (actx) { if (actx.state === 'suspended') actx.resume().catch(() => {}); return; }
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  for (const list of Object.values(SFX)) for (const f of list)
    fetch('assets/sfx/' + f + '.wav').then(r => r.arrayBuffer()).then(b => actx.decodeAudioData(b)).then(d => { bufs[f] = d; }).catch(() => {});
}
function sfx(k) {
  if (!S.sfx || !actx) return;
  const b = bufs[pick(SFX[k])]; if (!b) return;
  const src = actx.createBufferSource(), g = actx.createGain(); src.buffer = b; g.gain.value = (VOL[k] ?? 0.55) * 0.45;
  src.connect(g).connect(actx.destination); src.start();
}
function musicSync() {
  if (!music) { music = new Audio('assets/music/title.wav'); music.loop = true; music.volume = 0.1; }
  if (S.music) music.play().catch(() => {}); else music.pause();
}

// ---------------- canvas, map, camera ----------------
const cv = $('#world'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, Z = 3, VW = 0, VH = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = cv.width = Math.round(innerWidth * DPR); H = cv.height = Math.round(innerHeight * DPR);
  // Never show more than the map: tall phones zoom in instead of showing void.
  Z = Math.max(2, Math.round(Math.min(W / 352, H / 208)), Math.ceil(W / MPW), Math.ceil(H / MPH)); VW = W / Z; VH = H / Z;
}
addEventListener('resize', resize); resize();
let map = null, ground = null;
function buildMap(seed) {
  map = makeMap(seed);
  ground = document.createElement('canvas'); ground.width = MPW; ground.height = MPH;
  const g = ground.getContext('2d'), dirt = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && map.dirt[y * MW + x];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    let t;
    if (dirt(x, y)) {
      const u = !dirt(x, y - 1), d = !dirt(x, y + 1), l = !dirt(x - 1, y), r = !dirt(x + 1, y);
      t = u && l ? 12 : u && r ? 14 : d && l ? 36 : d && r ? 38 : u ? 13 : d ? 37 : l ? 24 : r ? 26 : 25;
    } else t = [0, 1, 2][map.grass[y * MW + x]];
    g.drawImage(SHEETS.t.img, (t % 12) * 16, Math.floor(t / 12) * 16, 16, 16, x * 16, y * 16, 16, 16);
  }
}
const cam = { x: MPW / 2, y: MPH / 2 };

// ---------------- world state ----------------
const chars = new Map(), mons = new Map(), profs = new Map(), fx = [];
let myId = null, started = false, snapN = 0, T = 0, hitstop = 0, shakeA = 0, hover = null;
const keys = {};
const P = { x: SPAWN_AT.x, y: SPAWN_AT.y, f: 1, a: 0, target: null, tx: null, ty: 0, cd: 0, hp: 100, dead: false, banned: false,
  atkT: 0, flash: 0, walk: 0, moving: false, pending: null, combat: 0, sendT: 0, sent: '', say: '', sayT: 0, pet: { x: 0, y: 0 } };
const myGear = () => ({ armor: !!S.own.armor, sw: S.inv['Espada Lendária do Gacha'] ? 3 : S.own.sword2 ? 2 : S.own.sword1 ? 1 : 0,
  aura: !!S.own.aura, title: !!S.own.title, vip: !!S.own.vip, pet: !!S.inv['Galinha de Estimação'] });
const myProf = () => ({ n: S.name, look: S.look, lv: S.lv, sp: S.sp, g: myGear(), k: 'p' });
function stats() {
  let atk = 10 + (S.lv - 1) * 3, def = S.lv - 1, hp = 100 + (S.lv - 1) * 12;
  if (S.own.sword1) atk += 60;
  if (S.own.sword2) atk += 400;
  if (S.inv['Espada Lendária do Gacha']) atk += 1000;
  if (S.own.armor) { def += 150; hp += 300; }
  if (S.own.vip) atk *= 1.2;
  if (S.own.aura) { atk *= 4; def *= 4; hp *= 4; }
  return { atk: Math.round(atk), def: Math.round(def), hp: Math.round(hp), pow: Math.round(atk * 3 + def * 2 + hp / 4) };
}
const banPrice = e => (e && profs.get(e.id)?.n === 'xX_Baleia_Xx' ? 50000 : 2500 + 500 * S.bans);

// ---------------- network ----------------
const net = { send() {}, online: false, ready: false, humans: 0, total: 0 };
let pendingHello = null;
function connect() {
  let settled = false;
  const offline = () => { if (settled) return; settled = true; startOffline(); };
  if (!/^https?:$/.test(location.protocol) || new URLSearchParams(location.search).has('offline')) return offline();
  let ws;
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); } catch { return offline(); }
  const timer = setTimeout(() => { try { ws.close(); } catch { /* ignore */ } offline(); }, 5000);
  ws.onopen = () => { if (settled) return; settled = true; clearTimeout(timer); net.online = true;
    net.send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }; };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } handle(m); };
  ws.onclose = () => { if (!settled) { clearTimeout(timer); offline(); } else if (net.online) lost(); };
  setInterval(() => net.send({ t: 'ping' }), 15000);
}
function startOffline() {
  net.online = false;
  const w = new World({});
  const s = w.connect(m => handle(JSON.parse(JSON.stringify(m))));
  net.send = m => w.recv(s, JSON.parse(JSON.stringify(m)));
  setInterval(() => w.tick(0.1), 100);
}
function handle(m) {
  switch (m.t) {
    case 's': return applySnap(m);
    case 'hi': buildMap(m.seed); net.ready = true; netText(); setTimeout(() => { if (pendingHello) { net.send(pendingHello); pendingHello = null; } }, 0); break;
    case 'r': onRoster(m.c); break;
    case 'welcome': myId = m.id; S.name = m.name; save(); startGame(); break;
    case 'err': titleError(m.msg); break;
    case 'chat': chatLine(m.k, m.who, m.text, m.id); break;
    case 'hit': if (m.by !== myId) { const e = mons.get(m.mid); if (e) { e.flash = 0.08; e.squash = 1; if (dist(e, cam2()) < 400) float(e.x, e.y - 18 * scaleOf(e), fmt(m.dmg), m.crit ? '#ffe08a' : '#d9d0ee', 0.8); } } break;
    case 'die': onDie(m); break;
    case 'hurt': onHurt(m); break;
    case 'banfx': banFx(m.id); break;
    case 'banned': onBanned(m); break;
    case 'unbanned': onUnbanned(m); break;
    case 'banok': S.bans++; ach('ban1'); if (S.bans >= 5) ach('ban5'); if (m.whale) ach('banwhale'); save(); refreshWins(); break;
    case 'rank': showRank(m.list); break;
    case 'boss': sfx('boss'); break;
    case 'full': net.online = false; titleError(m.msg); openWin('full', 'Servidor cheio', { cls: 'small', locked: true, render: b => { b.innerHTML =
      `<p>${esc(m.msg)}</p><div class="row end"><button class="btn gold" data-act="reload">Tentar de novo</button></div>`; } }); break;
    case 'kicked': net.online = false; openWin('kicked', 'Você entrou em outro lugar', { cls: 'small', locked: true, render: b => { b.innerHTML =
      '<p>Esse nome acabou de entrar em outra aba ou aparelho, então esta aba saiu.</p><div class="row end"><button class="btn gold" data-act="reload">Entrar de novo aqui</button></div>'; } }); break;
  }
}
const cam2 = () => (started ? P : { x: cam.x + VW / 2, y: cam.y + VH / 2 });
function lost() {
  net.online = false;
  openWin('lost', 'Conexão perdida', { cls: 'small', locked: true, render: b => { b.innerHTML =
    '<p>O servidor caiu (ou foi dormir). Seu progresso está salvo neste navegador.</p><div class="row end"><button class="btn gold" data-act="reload">Reconectar</button></div>'; } });
}
function netText() {
  const humans = [...profs.values()].filter(p => p.k === 'p').length, total = profs.size;
  const t = net.online ? `Online: ${total} (${humans} ${humans === 1 ? 'humano' : 'humanos'}, eu acho)` : `Offline: só você e ${total - humans} bots`;
  $('#net').textContent = t;
  $('#online').textContent = net.online ? `Servidor Brasil 1 · ${humans} ${humans === 1 ? 'jogador' : 'jogadores'} agora` : 'Servidor não encontrado: modo offline com bots';
}
function onRoster(list) {
  const ids = new Set();
  for (const p of list) {
    ids.add(p.id); const old = profs.get(p.id); profs.set(p.id, p);
    if (old && p.lv > old.lv && p.id !== myId) { const e = chars.get(p.id); if (e) lvlFx(e); }
  }
  for (const id of [...profs.keys()]) if (!ids.has(id)) profs.delete(id);
  netText(); refreshWins('roster');
}
function applySnap(m) {
  snapN++;
  for (const [id, x, y, f, a, dead] of m.c) {
    if (id === myId) continue;
    let e = chars.get(id);
    if (!e) { e = { id, x, y, tx: x, ty: y, f, a, atkT: 0, walk: 0, flash: 0, say: '', sayT: 0, banT: 0, pet: { x, y }, ph: Math.random() * 6 }; chars.set(id, e); }
    if (Math.hypot(x - e.x, y - e.y) > 80) { e.x = x; e.y = y; }
    e.tx = x; e.ty = y; e.f = f; e.dead = dead; e.sn = snapN;
    if (a !== e.a) { if (a > e.a) e.atkT = 0.24; e.a = a; }
  }
  for (const [id, e] of chars) if (e.sn !== snapN && !(e.banT > 0)) chars.delete(id);
  const seen = new Set();
  for (const [id, type, x, y, hp, max, a, f] of m.m) {
    seen.add(id);
    let e = mons.get(id);
    if (!e) { e = { id, type, x, y, tx: x, ty: y, hp, max, a, f, flash: 0, squash: 0, lunge: 0, dying: 0, spawnT: 0.3, ph: Math.random() * 6 }; mons.set(id, e); }
    e.tx = x; e.ty = y; e.hp = hp; e.max = max; e.f = f;
    if (a !== e.a) { e.lunge = 0.22; e.a = a; }
  }
  for (const [id, e] of mons) if (!seen.has(id) && !(e.dying > 0)) mons.delete(id);
}
function sendMe() { net.send({ t: 'me', lv: S.lv, sp: S.sp, g: myGear(), look: S.look }); }

// ---------------- your character ----------------
function step(e, tx, ty, spd, dt) {
  const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
  if (d < 0.5) return 0;
  const s = Math.min(d, spd * dt); e.x += dx / d * s; e.y += dy / d * s;
  if (Math.abs(dx) > 0.5) e.f = dx < 0 ? -1 : 1;
  return d - s;
}
function updateMe(dt) {
  P.atkT = Math.max(0, P.atkT - dt); P.flash = Math.max(0, P.flash - dt); P.sayT -= dt;
  if (P.dead || P.banned) return;
  const st = stats();
  P.cd -= dt; P.combat -= dt;
  if (P.combat <= 0 && P.hp < st.hp) P.hp = Math.min(st.hp, P.hp + st.hp * 0.05 * dt);
  if (P.pending && (P.pending.t -= dt) <= 0) { doHit(P.pending.mid); P.pending = null; }
  const spd = S.own.aura ? 86 : S.own.vip ? 74 : 64;
  let kx = 0, ky = 0;
  if (keys.a || keys.arrowleft) kx--; if (keys.d || keys.arrowright) kx++;
  if (keys.w || keys.arrowup) ky--; if (keys.s || keys.arrowdown) ky++;
  P.moving = false;
  if (kx || ky) {
    const l = Math.hypot(kx, ky); P.x += kx / l * spd * dt; P.y += ky / l * spd * dt;
    if (kx) P.f = kx < 0 ? -1 : 1; P.moving = true; P.target = null; P.tx = null;
  } else if (P.target) {
    const m = mons.get(P.target);
    if (!m || m.dying > 0) P.target = null;
    else if (dist(P, m) > 15 + 6 * (scaleOf(m) - 1)) { step(P, m.x, m.y, spd, dt); P.moving = true; }
    else { P.f = m.x < P.x ? -1 : 1;
      if (P.cd <= 0) { P.cd = S.own.vip ? 0.6 : 0.72; P.atkT = 0.24; P.a++; P.pending = { t: 0.07, mid: m.id }; } }
  } else if (P.tx != null) { if (step(P, P.tx, P.ty, spd, dt) <= 0.5) P.tx = null; else P.moving = true; }
  P.x = clamp(P.x, BOUNDS.x0, BOUNDS.x1); P.y = clamp(P.y, BOUNDS.y0, BOUNDS.y1);
  if (P.moving) P.walk += dt;
  if ((P.sendT -= dt) <= 0) {
    P.sendT = 0.1;
    const k = `${Math.round(P.x)},${Math.round(P.y)},${P.f},${P.a}`;
    if (k !== P.sent) { P.sent = k; net.send({ t: 'pos', x: Math.round(P.x), y: Math.round(P.y), f: P.f, a: P.a }); }
  }
}
const scaleOf = m => MON[m.type].scale || 1;
function doHit(mid) {
  const m = mons.get(mid); if (!m || m.dying > 0) return;
  const crit = Math.random() < 0.12, dmg = Math.max(1, Math.round(stats().atk * R(0.85, 1.15) * (crit ? 2 : 1)));
  net.send({ t: 'hit', mid, dmg, crit });
  m.hp -= dmg; m.flash = 0.08; m.squash = 1; P.combat = 4;
  float(m.x, m.y - 18 * scaleOf(m), (crit ? 'CRÍTICO ' : '') + fmt(dmg), crit ? '#ffcf3d' : '#ffffff', crit ? 1.35 : 1);
  hitstop = crit ? 0.06 : 0.035; shake(crit ? 3 : 1.4);
  sfx('hit');
}
function onDie(m) {
  const e = mons.get(m.mid);
  if (e) { e.dying = 0.35; e.flash = 0.06; for (let i = 0; i < 7; i++) fx.push({ k: 'poof', x: e.x, y: e.y - 6, vx: R(-30, 30), vy: R(-40, -5), t: 0, life: R(0.3, 0.55) }); }
  if (P.target === m.mid) P.target = null;
  if (m.by !== myId) return;
  S.kills++;
  const x = e ? e.x : P.x, y = e ? e.y : P.y, boss = MON[m.type]?.boss;
  float(x, y - 26 * (boss ? 2 : 1), S.buffs.xp > 0 ? '+0 EXP (x10!)' : '+0 EXP', '#9fd8ff', boss ? 1.8 : 1.1, 0.12);
  float(x, y - 36 * (boss ? 2 : 1), S.buffs.drop > 0 ? 'Drop: nada (x5!)' : 'Drop: nada', '#c9b8ec', 0.95, 0.4);
  sfx(boss ? 'big' : 'kill');
  if (boss) { S.king++; ach('king'); shake(6); }
  checkAch();
  const o = OFFERS.find(o => S.kills >= o.at && !S.offers[o.at]);
  if (o) { S.offers[o.at] = 1; setTimeout(() => { if (started && !P.banned && !P.dead) openOffer(o); }, 1200); }
  save();
}
function onHurt(m) {
  if (P.dead || P.banned || !started) return;
  const e = mons.get(m.mid), dmg = Math.max(1, Math.round(m.dmg * R(0.8, 1.2) - stats().def * 0.05));
  P.hp -= dmg; P.flash = 0.1; P.combat = 4; shake(1.5);
  float(P.x, P.y - 20, '-' + dmg, '#ff6b6b', 1);
  sfx('hurt');
  if (!P.target && P.tx == null && e) P.target = e.id;
  if (P.hp <= 0) { P.hp = 0; die(e ? MON[e.type].n : 'um monstro'); }
}
function die(killer) {
  P.dead = true; P.target = null; P.tx = null; S.deaths++;
  net.send({ t: 'dead' }); sfx('defeat'); ach('die'); save();
  let left = 10;
  const r = openWin('death', 'Você morreu', { cls: 'small bad', locked: true, render: b => { b.innerHTML =
    `<p>Morto por: <b>${esc(killer)}</b>.</p><p class="lead">EXP perdida: 0 (você não tinha nenhuma).</p>
    <div class="row"><button class="btn gold" data-act="revive" data-arg="pay">Reviver agora · 300 Cash</button>
    <button class="btn" data-act="revive" data-arg="free" ${left > 0 ? 'disabled' : ''}>${left > 0 ? `Esperar <span data-cd>${left}</span>s como um F2P` : 'Reviver de graça'}</button></div>`; } });
  const iv = setInterval(() => {
    if (!stack.includes(r)) return clearInterval(iv);
    left--; if (left <= 0) { clearInterval(iv); r.render(r.body); } else { const s = r.body.querySelector('[data-cd]'); if (s) s.textContent = left; }
  }, 1000);
}
function revive(paid) {
  if (paid && !charge(300)) return;
  P.dead = false; P.hp = stats().hp; P.x = SPAWN_AT.x; P.y = SPAWN_AT.y; P.target = null;
  net.send({ t: 'alive' }); closeWin('death'); hud();
}
function levelUp(n) {
  S.lv += n; lvlFx(P); sfx('lvl'); P.hp = stats().hp;
  float(P.x, P.y - 30, n > 1 ? `LEVEL UP x${n}!` : 'LEVEL UP!', '#ffcf3d', 1.6);
}

// ---------------- bans ----------------
function requestBan(id) {
  const e = chars.get(id), p = profs.get(id);
  if (!e || !p) return toast('Esse jogador sumiu', 'Saiu do jogo ou já foi banido.');
  if (P.banned) return toast('Banido não bane', 'Pague seu recurso primeiro.');
  if (!charge(banPrice(e))) return;
  closeAll(); closeCtx();
  net.send({ t: 'ban', id }); sfx('buy');
  toast('Pedido enviado ao GM', `${p.n} vai entender o poder do cash.`, 'd117');
}
function banFx(id) {
  const e = id === myId ? P : chars.get(id); if (!e) return;
  e.banT = 1.9;
  fx.push({ k: 'gm', e, x: e.x, y: e.y, t: 0, life: 2.4 });
}
function onBanned(m) {
  P.banned = true; P.target = null; P.tx = null; P.pending = null;
  closeAll(); sfx('defeat'); ach('banned');
  const until = Date.now() + m.secs * 1000;
  const r = openWin('banned', 'VOCÊ FOI BANIDO', { cls: 'small bad', locked: true, render: b => { b.innerHTML =
    `<p>Banido por <b>${esc(m.by)}</b>.</p><p>Motivo: ${esc(m.reason)}.</p>
    <p class="lead">Fila do suporte: posição <span data-q></span> · liberação em <span data-cd></span></p>
    <div class="row"><button class="btn gold" data-act="appeal">Pagar recurso · 5.000 Cash</button></div>
    <p class="fine">Recurso pago é analisado na hora. Recurso grátis entra na fila.</p>`; } });
  const tick = () => {
    if (!stack.includes(r)) return clearInterval(iv);
    const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    const q = r.body.querySelector('[data-q]'), c = r.body.querySelector('[data-cd]');
    if (q) q.textContent = fmt(Math.max(1, Math.round(48213 * s / 180)));
    if (c) c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const iv = setInterval(tick, 1000); tick();
}
function onUnbanned(m) {
  P.banned = false; P.banT = 0; P.x = SPAWN_AT.x; P.y = SPAWN_AT.y; P.hp = stats().hp;
  closeWin('banned'); sfx('lvl');
  toast(m.how === 'paid' ? 'Recurso aceito!' : 'Você cumpriu a pena', m.how === 'paid' ? 'O suporte analisou em 0,3 segundos.' : 'Bem-vindo de volta. Comporte-se (ou pague).');
}

// ---------------- money ----------------
function charge(cost) {
  const c = S.coupon && cost > 0 ? Math.ceil(cost * 0.95) : cost;
  if (S.cp < c) { sfx('deny'); openRecharge({ missing: c - S.cp }); return false; }
  S.cp -= c;
  if (S.coupon && cost > 0) { S.coupon = false; toast('Cupom usado', `Você economizou ${fmt(cost - c)} Cash. Valeu a pena? Não.`, 't117'); }
  float(P.x, P.y - 24, '-' + fmt(c) + ' Cash', '#ffcf3d', 0.9);
  return true;
}
function buy(id) {
  const it = ITEMS.find(i => i.id === id); if (!it) return;
  if (!it.rep && S.own[id]) return;
  if (id === 'coupon' && S.coupon) return toast('Você já tem um cupom ativo', 'Use antes de comprar outro.');
  if (!charge(it.price)) return;
  sfx('buy');
  switch (id) {
    case 'lv1': levelUp(1); break;
    case 'lv10': levelUp(10); break;
    case 'lv100': levelUp(100); break;
    case 'xp': S.buffs.xp += 600; sfx('potion'); break;
    case 'drop': S.buffs.drop += 600; sfx('potion'); break;
    case 'slot': S.slots += 8; break;
    case 'coupon': S.coupon = true; break;
    default: S.own[id] = true;
      if (id === 'armor' || id === 'aura') { lvlFx(P); shake(4); P.hp = stats().hp; }
  }
  if (it.ann) net.send({ t: 'buy', item: it.name });
  if (id === 'win') { ach('win'); afterChange(); return openEnding(); }
  toast('Comprou: ' + it.name, 'Obrigado pela preferência!', it.ref);
  afterChange();
}
function afterChange() { P.hp = Math.min(P.hp, stats().hp); save(); sendMe(); checkAch(); refreshWins('state'); hud(); drawPortrait(); }
function roll() {
  S.pity++;
  if (S.pity >= 100) { S.pity = 0; return LOOT[5]; }
  let r = Math.random() * 100;
  for (const l of LOOT) if ((r -= l[2]) < 0) { if (l[1] === 4) S.pity = 0; return l; }
  return LOOT[0];
}
function openBoxes(n) {
  if (!charge(300 * n)) return;
  const got = [], hadPet = !!S.inv['Galinha de Estimação'];
  for (let i = 0; i < n; i++) { const l = roll(); got.push(l); S.inv[l[0]] = (S.inv[l[0]] || 0) + 1; }
  S.boxes += n;
  const best = Math.max(...got.map(l => l[1]));
  sfx('chest'); setTimeout(() => sfx(best >= 3 ? 'lvl' : best >= 2 ? 'gem' : 'roll'), 380);
  if (best === 4) { ach('legend'); net.send({ t: 'buy', item: 'a Espada Lendária numa caixa' }); }
  if (!hadPet && S.inv['Galinha de Estimação']) { ach('pet'); toast('Galinha de Estimação!', 'Agora ela te segue pra todo lado. Ela também não dá EXP.', 'c150'); }
  openWin('loot', n > 1 ? 'Caixa Misteriosa x10' : 'Caixa Misteriosa', { cls: 'mid', render: b => { b.innerHTML =
    `<div class="loot">${got.map((l, i) => `<div class="lootc" style="--r:${RAR[l[1]][1]};animation-delay:${i * 0.12}s">${ico(l[3], 40)}<span>${esc(l[0])}</span><small>${RAR[l[1]][0]}</small></div>`).join('')}</div>
    <p class="lead" style="margin-top:12px">Lendário garantido em ${100 - S.pity} caixas. Saldo: ${fmt(S.cp)} Cash.</p>
    <div class="row end"><button class="btn buy" data-act="box" data-arg="1">Abrir 1x · 300 Cash</button><button class="btn buy" data-act="box" data-arg="10">10x · 3.000 Cash</button></div>`; } });
  afterChange();
}
function wish() {
  if (!charge(100)) return;
  S.wishes++; sfx('gem');
  chatLine('sys', '', '[Poço dos Desejos] ' + pick(WISHES));
  if (S.wishes >= 10) ach('wish');
  save(); hud();
}
function checkAch() {
  if (S.kills >= 1) ach('kill1'); if (S.kills >= 50) ach('kill50'); if (S.kills >= 300) ach('kill300');
  if (S.kills >= 100 && !S.sp) ach('f2p');
  if (S.recharges >= 1) ach('rec1');
  if (S.sp >= 50000) ach('whale1'); if (S.sp >= 1000000) ach('whale2'); if (S.sp >= 10000000) ach('whale3');
  if (S.lv >= 50) ach('lv50'); if (S.boxes >= 50) ach('box50');
}
function ach(id) {
  if (S.ach[id]) return;
  const a = ACH.find(x => x[0] === id); if (!a) return;
  S.ach[id] = Date.now(); save();
  toast('Conquista: ' + a[1], a[2], 'd89'); chatLine('ach', '', `Conquista desbloqueada: ${a[1]}`); sfx('gem');
}

// ---------------- windows ----------------
const layer = $('#layer'), stack = [];
function openWin(id, title, o = {}) {
  closeWin(id);
  const w = document.createElement('section');
  w.className = 'win panel ' + (o.cls || ''); w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', title);
  w.innerHTML = '<header><h2></h2><button class="x" aria-label="Fechar">×</button></header><div class="body"></div>';
  w.querySelector('h2').textContent = title;
  const r = { id, w, body: w.querySelector('.body'), locked: !!o.locked, render: o.render, tag: o.tag };
  w.querySelector('.x').hidden = r.locked;
  w.querySelector('.x').addEventListener('click', () => { sfx('close'); closeWin(id); });
  layer.append(w); stack.push(r); layer.classList.add('on'); sfx('open');
  if (o.render) o.render(r.body);
  return r;
}
function closeWin(id) {
  const i = stack.findIndex(r => r.id === id); if (i < 0) return;
  const [r] = stack.splice(i, 1); r.w.remove();
  if (!stack.length) layer.classList.remove('on');
}
function closeAll() { for (const r of [...stack]) if (!r.locked) closeWin(r.id); }
function setLocked(id, v) { const r = stack.find(r => r.id === id); if (r) { r.locked = v; r.w.querySelector('.x').hidden = v; } }
function refreshWins(tag) { for (const r of stack) if (r.tag && (!tag || r.tag === tag || r.tag === 'both')) r.render(r.body); }
const bodyOf = id => stack.find(r => r.id === id)?.body;
layer.querySelector('.dim').addEventListener('click', () => { const top = stack[stack.length - 1]; if (top && !top.locked) { sfx('close'); closeWin(top.id); } });
layer.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  act(b.dataset.act, b.dataset.arg);
});
function act(a, arg) {
  sfx('click');
  switch (a) {
    case 'recharge': return openRecharge();
    case 'buy': return buy(arg);
    case 'box': return openBoxes(+arg);
    case 'banlist': return openBanList();
    case 'ban': return requestBan(+arg);
    case 'pkg': rc.pkg = PKGS.find(p => p.id === arg); rc.step = 'method'; return renderRecharge();
    case 'method': rc.method = METHODS.find(m => m.id === arg); rc.step = 'confirm'; return renderRecharge();
    case 'rc-back': rc.step = rc.step === 'confirm' ? 'method' : 'pick'; if (rc.step === 'pick' && rc.offer) return closeWin('recharge'); return renderRecharge();
    case 'rc-pay': return rcPay();
    case 'rc-again': Object.assign(rc, { step: 'pick', pkg: null, offer: false, missing: 0 }); return renderRecharge();
    case 'rc-shop': closeWin('recharge'); if (!bodyOf('shop')) openShop(); return;
    case 'close': return closeWin(arg);
    case 'revive': return revive(arg === 'pay');
    case 'appeal': if (charge(5000)) net.send({ t: 'appeal' }); return;
    case 'offer': { const o = OFFERS.find(o => o.at === +arg); closeWin('offer'); return openRecharge({ pkg: { id: 'offer', name: o.name, cp: o.cp, c: o.c }, offer: true }); }
    case 'sell': { const n = S.inv[arg] || 0; if (!n) return; delete S.inv[arg]; toast(`Vendeu ${fmt(n)}x ${arg}`, 'Por 0 Cash. O mercado está aquecido.'); save(); return refreshWins(); }
    case 'inspect': return openInspect(+arg);
    case 'music': S.music = !S.music; musicSync(); save(); return refreshWins();
    case 'sfx': S.sfx = !S.sfx; save(); return refreshWins();
    case 'credits': return openCredits();
    case 'surgery': return openCreator(true);
    case 'reset': return openWin('reset', 'Apagar personagem?', { cls: 'small bad', render: b => { b.innerHTML =
      '<p>Apaga nível, cash, itens e conquistas deste navegador. Não dá pra desfazer.</p><div class="row end"><button class="btn" data-act="close" data-arg="reset">Cancelar</button><button class="btn hot" data-act="reset2">Apagar tudo</button></div>'; } });
    case 'reset2': { const tok = S.token; S = DEF(); S.token = tok; save(); location.reload(); return; }
    case 'reload': location.reload(); return;
    case 'copy': return copyScore();
    case 'keep': return closeWin('end');
    case 'cc-tab': cc.tab = +arg; return renderCreator();
    case 'cc-part': cc.look[cc.tab] = (cc.look[cc.tab] + +arg + 12) % 12; return renderCreator();
    case 'cc-col': cc.look[3 + cc.tab] = +arg; return renderCreator();
    case 'cc-skin': cc.look[6] = +arg; return renderCreator();
    case 'cc-extra': if (+arg === 5 && !S.own.vip) { sfx('deny'); return toast('Coroa só pra VIP', 'Compre o VIP Diamante na Loja de Cash. Óbvio.', 'd56'); } cc.look[7] = +arg; return renderCreator();
    case 'cc-rand': { const L = randomLook().split('-').map(Number); cc.look = L; return renderCreator(); }
    case 'cc-ok': return creatorDone();
  }
}

function openShop() {
  openWin('shop', 'Loja de Cash', { cls: 'sale', tag: 'state', render: b => { b.innerHTML =
    `<div class="shopbar"><span>Saldo: <b class="gold">${fmt(S.cp)} Cash</b></span>${S.coupon ? '<span class="tagchip">Cupom 5% ativo</span>' : ''}<button class="btn hot sm" data-act="recharge">Recarregar</button></div>
    <div class="grid">${ITEMS.map(card).join('')}</div>
    <p class="fine">Tudo aqui custa Cash, e Cash é de graça. Nenhum dinheiro de verdade existe neste jogo.</p>`; } });
}
function card(it) {
  const owned = !it.rep && !it.box && !it.ban && S.own[it.id];
  let btn;
  if (owned) btn = '<button class="btn" disabled>Comprado</button>';
  else if (it.box) btn = '<button class="btn buy" data-act="box" data-arg="1">1x · 300</button><button class="btn buy" data-act="box" data-arg="10">10x · 3.000</button>';
  else if (it.ban) btn = `<button class="btn hot" data-act="banlist">Escolher alvo · ${fmt(banPrice())}</button>`;
  else btn = `<button class="btn buy" data-act="buy" data-arg="${it.id}">${fmt(it.price)} Cash</button>`;
  return `<article class="card${owned ? ' owned' : ''}">${it.tag ? `<span class="sticker">${it.tag}</span>` : ''}${ico(it.ref, 48, it.gold)}<h3>${it.name}</h3><p>${it.desc}</p><div class="row">${btn}</div></article>`;
}

const rc = { step: 'pick', pkg: null, method: null, missing: 0, offer: false };
const FOOT = '<p class="fine">Simulação de brincadeira: nenhum dado é pedido e nenhum dinheiro de verdade é cobrado.</p>';
function openRecharge(o = {}) {
  Object.assign(rc, { step: o.pkg ? 'method' : 'pick', pkg: o.pkg || null, method: null, missing: o.missing || 0, offer: !!o.offer });
  openWin('recharge', 'Recarregar Cash', { cls: 'sale', render: renderRecharge });
}
function renderRecharge(b) {
  b = b || bodyOf('recharge'); if (!b) return;
  if (rc.step === 'pick') b.innerHTML = `${rc.missing ? `<p class="warn">Faltam <b>${fmt(rc.missing)} Cash</b>. Que tal uma recarguinha?</p>` : ''}
    <p class="lead">Escolha um pacote:</p>
    <div class="pkgs">${PKGS.map(p => `<button class="pkg" data-act="pkg" data-arg="${p.id}">${p.tag ? `<span class="sticker">${p.tag}</span>` : ''}${ico('t93', 32)}<b>${fmt(p.cp)} Cash</b><span class="price">${brl(p.c)}</span></button>`).join('')}</div>${FOOT}`;
  else if (rc.step === 'method') b.innerHTML = `<div class="sum">${esc(rc.pkg.name)}: <b class="gold">${fmt(rc.pkg.cp)} Cash</b> por <b>${brl(rc.pkg.c)}</b></div>
    <p class="lead">Forma de pagamento:</p>
    <div class="methods">${METHODS.map(m => `<button class="method" data-act="method" data-arg="${m.id}"><b>${m.name}</b><span>${m.sub}</span></button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="rc-back">Voltar</button></div>${FOOT}`;
  else if (rc.step === 'confirm') b.innerHTML = `<div class="sum">Pacote: <b class="gold">${fmt(rc.pkg.cp)} Cash</b><br>Valor: <b>${brl(rc.pkg.c)}</b> (de mentira)<br>Pagamento: ${rc.method.name}</div>
    <p>Tem certeza?</p>
    <div class="row"><button class="btn buy big" data-act="rc-pay">Sim, pagar</button><button class="btn hot big" data-act="rc-pay">Com certeza</button><button class="btn" data-act="rc-back">Voltar</button></div>${FOOT}`;
  else if (rc.step === 'proc') b.innerHTML = '<p class="lead">Processando pagamento…</p><div class="prog"><i data-bar></i></div><div class="steps" data-steps></div>';
  else if (rc.step === 'done') b.innerHTML = `<p class="bigwin">+${fmt(rc.pkg.cp)} Cash</p><p style="text-align:center">Recarga aprovada! Saldo: <b class="gold">${fmt(S.cp)} Cash</b></p>
    <div class="row" style="justify-content:center"><button class="btn gold" data-act="rc-shop">Ir pra Loja</button><button class="btn hot" data-act="rc-again">Recarregar de novo</button><button class="btn" data-act="close" data-arg="recharge">Fechar</button></div>${FOOT}`;
}
function rcPay() {
  if (rc.step !== 'confirm') return;
  rc.step = 'proc'; setLocked('recharge', true); renderRecharge();
  const b = bodyOf('recharge'), bar = b.querySelector('[data-bar]'), box = b.querySelector('[data-steps]');
  const lines = ['Conectando ao Banco Imaginário S.A.…', rc.method.step, 'Ignorando o limite do cartão…', 'Pagamento aprovado!'];
  let i = 0; sfx('roll');
  const next = () => {
    if (i < lines.length) {
      const p = document.createElement('p'); p.textContent = lines[i]; box.append(p);
      bar.style.width = ((i + 1) / lines.length * 100) + '%'; i++;
      setTimeout(next, i === lines.length ? 450 : 650);
    } else finishPay();
  };
  setTimeout(next, 150);
}
function finishPay() {
  const p = rc.pkg;
  S.cp += p.cp; S.sp += p.c; S.recharges++; S.bills[rc.method.id] = (S.bills[rc.method.id] || 0) + p.c;
  net.send({ t: 'pay', c: p.c }); sfx('pay');
  for (let i = 0; i < 18; i++) fx.push({ k: 'coin', x: P.x, y: P.y - 10, vx: R(-50, 50), vy: R(-130, -60), t: 0, life: R(0.7, 1.1) });
  float(P.x, P.y - 26, '+' + fmt(p.cp) + ' Cash', '#ffcf3d', 1.4);
  rc.step = 'done'; setLocked('recharge', false); renderRecharge(); afterChange();
}

function openOffer(o) {
  let left = 30; sfx('alert');
  const r = openWin('offer', o.title, { cls: 'small sale', render: b => { b.innerHTML =
    `<p class="bigwin">${fmt(o.cp)} Cash</p><p style="text-align:center"><s class="lead">${brl(o.was)}</s> por <b class="gold">${brl(o.c)}</b></p>
    <p style="text-align:center">${esc(o.name)} · acaba em <span data-cd>00:30</span></p>
    <div class="row" style="justify-content:center"><button class="btn hot big" data-act="offer" data-arg="${o.at}">QUERO!</button></div>
    <p style="text-align:center;margin:6px 0 0"><button class="linkbtn" data-act="close" data-arg="offer">Não, obrigado. Eu gosto de sofrer.</button></p>
    <p class="fine">Dinheiro de mentira, desconto de mentira, urgência de mentira.</p>`; } });
  const iv = setInterval(() => {
    if (!stack.includes(r)) return clearInterval(iv);
    if (--left <= 0) { clearInterval(iv); return closeWin('offer'); }
    const s = r.body.querySelector('[data-cd]'); if (s) s.textContent = '00:' + String(left).padStart(2, '0');
  }, 1000);
}

function openInv() {
  openWin('inv', 'Inventário', { cls: 'mid', tag: 'state', render: b => {
    const items = Object.entries(S.inv).filter(([, n]) => n > 0);
    b.innerHTML = `<p class="lead">Espaços: <b>${items.length}/${S.slots}</b> · Drops de monstros até hoje: <b>0</b></p>
    ${items.length ? `<div class="list">${items.map(([n, c]) => { const l = LOOT.find(x => x[0] === n) || [n, 0, 0, 'd113'];
      return `<div class="li">${ico(l[3], 32)}<div class="grow"><b style="color:${RAR[l[1]][1]}">${esc(n)}</b><small>${RAR[l[1]][0]} · x${fmt(c)}</small></div>${l[1] >= 3 ? '<small>equipado</small>' : `<button class="btn sm" data-act="sell" data-arg="${esc(n)}">Vender</button>`}</div>`; }).join('')}</div>`
      : '<p>Vazio. Os monstros não dropam nada, lembra? A Caixa Misteriosa fica na Loja de Cash.</p>'}`; } });
}
function openBanList() {
  openWin('banlist', 'Central de Banimentos do GM', { cls: 'mid bad', tag: 'both', render: b => {
    const list = [...chars.values()].filter(e => profs.get(e.id) && !(e.banT > 0)).sort((a, z) => profs.get(z.id).sp - profs.get(a.id).sp);
    b.innerHTML = `<p class="lead">O GM Ganancioso bane qualquer um. É só pagar. Preço atual: <b class="gold">${fmt(banPrice())} Cash</b> (sobe 500 a cada banimento).</p>
    <div class="list">${list.map(e => { const p = profs.get(e.id);
      return `<div class="li">${lookImg(p.look, p.g?.armor)}<div class="grow"><b>${esc(p.n)}</b><small>Nível ${fmt(p.lv)} · gastou ${brl(p.sp)}</small></div><button class="btn hot sm" data-act="ban" data-arg="${e.id}">Banir · ${fmt(banPrice(e))}</button></div>`; }).join('') || '<p>Ninguém online pra banir. Que tristeza.</p>'}</div>
    <p class="fine">Jogadores de verdade ficam banidos 3 minutos (ou até pagarem o recurso). Bots voltam com outro nome.</p>`; } });
}
function openInspect(id) {
  const p = profs.get(id); if (!p) return;
  const g = p.g || {}, gear = [g.sw === 3 ? 'Espada Lendária do Gacha' : g.sw === 2 ? 'Espada do Cartão Black' : g.sw === 1 ? 'Espada Pay-to-Win' : 'Graveto inicial',
    g.armor && 'Armadura de Ouro Maciço', g.aura && 'Aura de Baleia', g.vip && 'VIP Diamante', g.pet && 'Galinha de Estimação'].filter(Boolean);
  openWin('inspect', p.n, { cls: 'small', render: b => { b.innerHTML =
    `<div class="row">${lookImg(p.look, g.armor)}<div><b>${esc(p.n)}</b>${g.title ? ' <span class="gold">[BALEIA]</span>' : ''}<br><small class="lead">Nível ${fmt(p.lv)} · gastou ${brl(p.sp)}</small></div></div>
    <div class="sum" style="margin-top:10px">${gear.map(esc).join('<br>')}<br>EXP ganha na vida: 0 · Drops: 0</div>
    <div class="row end"><button class="btn hot" data-act="ban" data-arg="${id}">Banir · ${fmt(banPrice(chars.get(id)))} Cash</button></div>`; } });
}
function openRank() {
  openWin('rank', 'Ranking: quem mais gastou', { cls: 'mid', render: b => { b.innerHTML = '<p class="lead">Consultando o servidor…</p>'; } });
  net.send({ t: 'rank' });
}
function showRank(list) {
  const b = bodyOf('rank'); if (!b) return;
  if (list[0] && list[0].pl && list[0].n === S.name) ach('rank1');
  b.innerHTML = `<div class="list">${list.map((x, i) => `<div class="li${x.pl && x.n === S.name ? ' meRow' : ''}${x.ban ? ' gone' : ''}"><span class="pos">${i + 1}</span><div class="grow"><b>${esc(x.n)}</b><small>Nível ${fmt(x.lv)}${x.ban ? ' · BANIDO' : x.on ? ' · online' : ''}</small></div><span class="num gold">${brl(x.sp)}</span></div>`).join('')}</div>
    <p class="fine">Ordenado por dinheiro de mentira gasto. Nível não importa, só a fatura.</p>`;
}
function openAch() {
  const got = ACH.filter(a => S.ach[a[0]]).length;
  openWin('ach', `Conquistas (${got}/${ACH.length})`, { cls: 'mid', render: b => { b.innerHTML =
    `<div class="list">${ACH.map(a => `<div class="li ach${S.ach[a[0]] ? ' got' : ''}">${ico(S.ach[a[0]] ? 'd89' : 'd91', 32)}<div class="grow"><b>${a[1]}</b><small>${a[2]}</small></div></div>`).join('')}</div>`; } });
}
function openOptions() {
  openWin('opt', 'Opções', { cls: 'small', tag: 'state', render: b => { b.innerHTML =
    `<div class="list">
      <div class="li"><div class="grow"><b>Música</b></div><button class="btn sm" data-act="music">${S.music ? 'Ligada' : 'Desligada'}</button></div>
      <div class="li"><div class="grow"><b>Efeitos sonoros</b></div><button class="btn sm" data-act="sfx">${S.sfx ? 'Ligados' : 'Desligados'}</button></div>
      <div class="li"><div class="grow"><b>Mudar visual</b><small>Cirurgia plástica: 2.000 Cash</small></div><button class="btn gold sm" data-act="surgery">Abrir</button></div>
      <div class="li"><div class="grow"><b>Créditos</b></div><button class="btn sm" data-act="credits">Ver</button></div>
      <div class="li"><div class="grow"><b>Apagar personagem</b><small>Começa do zero neste navegador</small></div><button class="btn hot sm" data-act="reset">Apagar</button></div>
    </div><p class="fine">Personagem: ${esc(S.name)} · ${net.online ? 'online' : 'modo offline'}. Atalhos: WASD/setas andam, Enter abre o chat, Esc fecha janelas.</p>`; } });
}
function openCredits() {
  openWin('credits', 'Créditos', { cls: 'small', render: b => { b.innerHTML =
    `<p><b>Arte e fontes:</b> Kenney, pacotes Tiny Dungeon e Tiny Town e as fontes Kenney Pixel e Mini Square (CC0). <a href="https://kenney.nl" target="_blank" rel="noopener">kenney.nl</a></p>
    <p><b>Monstros extras:</b> Clint Bellanger, Tiny Creatures (CC0). <a href="https://opengameart.org/content/tiny-creatures" target="_blank" rel="noopener">opengameart.org</a></p>
    <p><b>Música e efeitos sonoros:</b> Juhani Junkala (SubspaceAudio), 5 Chiptunes e 512 Sound Effects (CC0). <a href="https://opengameart.org/content/512-sound-effects-8-bit-style" target="_blank" rel="noopener">opengameart.org</a></p>
    <p><b>Código, acessórios e mistura dos visuais:</b> Claude (IA da Anthropic).</p>
    <p class="fine">Jogo de brincadeira. Nenhum dinheiro de verdade é pedido, cobrado ou guardado.</p>`; } });
}
function openEnding() {
  const bills = METHODS.filter(m => S.bills[m.id]).map(m => `${m.bill}: <b>${brl(S.bills[m.id])}</b>`).join('<br>');
  sfx('lvl'); for (let i = 0; i < 40; i++) fx.push({ k: 'coin', x: P.x + R(-30, 30), y: P.y - 20, vx: R(-70, 70), vy: R(-170, -80), t: 0, life: R(0.9, 1.5) });
  openWin('end', 'VOCÊ ZEROU O P2W ONLINE', { cls: 'mid sale', locked: true, render: b => { b.innerHTML =
    `<p class="bigwin">Parabéns!</p><p style="text-align:center">Você comprou o botão e ganhou o jogo. Nada mais justo.</p>
    <div class="sum">Nível ${fmt(S.lv)} (todos comprados)<br>Monstros mortos: ${fmt(S.kills)} · EXP ganha: 0 · Drops: 0<br>
    Jogadores banidos: ${fmt(S.bans)} · Caixas abertas: ${fmt(S.boxes)}<br>Total gasto (de mentira): <b class="gold">${brl(S.sp)}</b>${bills ? '<br>' + bills : ''}</div>
    <div class="row end"><button class="btn" data-act="copy">Copiar placar</button><button class="btn gold" data-act="keep">Continuar sendo rico</button></div>`; } });
}
function copyScore() {
  const txt = `P2W Online: zerei!\nNível ${fmt(S.lv)} comprado, 0 de EXP em ${fmt(S.kills)} monstros.\nGastei ${brl(S.sp)} de mentira e bani ${fmt(S.bans)} jogadores.`;
  navigator.clipboard?.writeText(txt).then(() => toast('Placar copiado', 'Cola no grupo dos amigos.')).catch(() => {
    const b = bodyOf('end'); if (b) { const t = document.createElement('textarea'); t.value = txt; t.rows = 3; t.style.width = '100%'; b.append(t); t.select(); }
  });
}

// ---------------- character creator ----------------
const cc = { look: parseLook(DEFAULT_LOOK), tab: 0, paid: false };
const swColor = i => (HUES[i] === 'k' ? '#2a2630' : HUES[i] === 'w' ? '#ece8f2' : `hsl(${HUES[i]},70%,52%)`);
function openCreator(paid) {
  cc.look = parseLook(S.look); cc.tab = 0; cc.paid = !!paid;
  openWin('creator', paid ? 'Cirurgia Plástica · 2.000 Cash' : 'Criar personagem', { cls: 'mid', render: renderCreator });
}
function renderCreator(b) {
  b = b || bodyOf('creator'); if (!b) return;
  const t = cc.tab, L = cc.look, tabs = ['Cabeça', 'Corpo', 'Pés', 'Pele', 'Acessório'];
  let ctl = '';
  if (t < 3) ctl = `<div class="cycle"><button class="btn" data-act="cc-part" data-arg="-1" aria-label="Modelo anterior">&lt;</button><span>Modelo ${L[t] + 1} de 12</span><button class="btn" data-act="cc-part" data-arg="1" aria-label="Próximo modelo">&gt;</button></div>
    <p class="lbl">Cor: <b>${HUE_NAMES[L[3 + t]]}</b></p><div class="sws">${HUES.map((h, i) => `<button class="sw${i ? '' : ' orig'}${L[3 + t] === i ? ' on' : ''}" style="--c:${i ? swColor(i) : '#000'}" data-act="cc-col" data-arg="${i}" aria-label="${HUE_NAMES[i]}"></button>`).join('')}</div>`;
  else if (t === 3) ctl = `<p class="lbl">Tom de pele: <b>${SKIN_NAMES[L[6]]}</b></p><div class="sws">${SKIN_TONES.map((s, i) => `<button class="sw${L[6] === i ? ' on' : ''}" style="--c:#${s[0]}" data-act="cc-skin" data-arg="${i}" aria-label="${SKIN_NAMES[i]}"></button>`).join('')}</div>`;
  else ctl = `<div class="list" style="margin-bottom:12px">${EXTRA_NAMES.map((n, i) => `<button class="method${L[7] === i ? ' on' : ''}" data-act="cc-extra" data-arg="${i}" aria-pressed="${L[7] === i}"><b>${n}</b>${i === 5 && !S.own.vip ? '<span>Bloqueado: compre o VIP Diamante</span>' : ''}</button>`).join('')}</div>`;
  b.innerHTML = `<div class="cc"><canvas id="ccPrev" width="20" height="20" aria-label="Prévia do personagem"></canvas><div class="ccside">
    <div class="tabs">${tabs.map((n, i) => `<button data-act="cc-tab" data-arg="${i}" aria-pressed="${i === t}">${n}</button>`).join('')}</div>
    ${ctl}
    <div class="row"><button class="btn" data-act="cc-rand">Aleatório</button><button class="btn buy" data-act="cc-ok">${cc.paid ? 'Pagar 2.000 Cash' : 'Pronto'}</button></div>
  </div></div>`;
}
function creatorDone() {
  const look = cc.look.join('-');
  if (!validLook(look)) return;
  if (cc.paid) { if (look === S.look) return closeWin('creator'); if (!charge(2000)) return; ach('surgery'); }
  S.look = look; S.lookDone = true; save(); closeWin('creator'); drawPortrait();
  if (started) { sendMe(); toast('Visual novo!', cc.paid ? 'O cirurgião agradece os 2.000 Cash.' : 'Ficou ótimo.'); hud(); }
  else if (cc.enterAfter) { cc.enterAfter = false; enter(); }
}
function drawLookPreview(canvas, look, gold) {
  if (!canvas) return;
  const g = canvas.getContext('2d'); g.clearRect(0, 0, 20, 20); g.imageSmoothingEnabled = false;
  const bob = Math.round(Math.sin(T * 3) * 0.6);
  g.fillStyle = '#0003'; g.fillRect(5, 18, 10, 1);
  g.drawImage(lookCanvas(look, gold ? 'g' : null), 2, 2 + bob);
}

// ---------------- chat, toasts, HUD ----------------
const log = $('#chatLog');
function chatLine(k, who, text, id) {
  const p = document.createElement('p'); p.className = id === myId ? 'me' : k;
  if (who) { const b = document.createElement('b'); b.textContent = who + ': '; p.append(b); }
  p.append(text); log.append(p);
  while (log.children.length > 80) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
  if (id != null) { const e = id === myId ? P : chars.get(id); if (e) { e.say = text; e.sayT = 4.5; } }
}
function toast(title, text, ref) {
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = `${ref ? ico(ref, 32) : ''}<div><b></b><span class="tt"></span></div>`;
  t.querySelector('b').textContent = title; t.querySelector('.tt').textContent = text || '';
  $('#toasts').append(t);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, 3600);
}
function hud() {
  if (!started) return;
  const st = stats();
  $('#meName').textContent = S.name;
  $('#meTitle').textContent = S.own.title ? '[BALEIA]' : !S.sp ? '[F2P]' : S.own.vip ? '[VIP]' : '';
  $('#meLv').textContent = fmt(S.lv);
  $('#hpFill').style.width = (P.hp / st.hp * 100) + '%';
  $('#hpTxt').textContent = `HP ${fmt(P.hp)} / ${fmt(st.hp)}`;
  $('#meStats').innerHTML = `ATK <b>${fmt(st.atk)}</b> · DEF <b>${fmt(st.def)}</b> · Poder <b>${fmt(st.pow)}</b><br>Abates <b>${fmt(S.kills)}</b> · EXP ganha <b>0</b> · Drops <b>0</b>`;
  $('#cpTxt').textContent = fmt(S.cp);
  const bf = [];
  if (S.buffs.xp > 0) bf.push(`EXP x10 ${Math.floor(S.buffs.xp / 60)}:${String(Math.floor(S.buffs.xp % 60)).padStart(2, '0')}`);
  if (S.buffs.drop > 0) bf.push(`Drop x5 ${Math.floor(S.buffs.drop / 60)}:${String(Math.floor(S.buffs.drop % 60)).padStart(2, '0')}`);
  if (S.coupon) bf.push('Cupom 5%');
  $('#buffs').innerHTML = bf.map(b => `<span>${b}</span>`).join('');
}
function drawPortrait() {
  const c = $('#portrait'), g = c.getContext('2d');
  g.clearRect(0, 0, 16, 16); g.imageSmoothingEnabled = false; g.drawImage(lookCanvas(S.look, S.own.armor ? 'g' : null), 0, 0);
}

// ---------------- effects ----------------
function float(x, y, txt, col, sc = 1, delay = 0) { fx.push({ k: 'txt', x, y, txt, col, sc, t: -delay, life: 1.1 }); }
function shake(a) { shakeA = Math.max(shakeA, a); }
function lvlFx(e) { fx.push({ k: 'lvl', e, t: 0, life: 1.1 }); for (let i = 0; i < 10; i++) fx.push({ k: 'spark', x: e.x + R(-9, 9), y: e.y - R(0, 12), vy: R(-45, -25), t: 0, life: R(0.6, 1), col: '#ffe08a' }); }

// ---------------- input ----------------
function toWorld(cx, cy) { return { x: cam.x + cx * DPR / Z, y: cam.y + cy * DPR / Z }; }
function pickAt(x, y) {
  let best = null, by = -1;
  const test = (e, sc, kind) => { if (Math.abs(x - e.x) < 8 * sc + 2 && y > e.y - 16 * sc - 3 && y < e.y + 3 && e.y > by) { best = { kind, e }; by = e.y; } };
  for (const m of mons.values()) if (!(m.dying > 0)) test(m, scaleOf(m), 'mon');
  for (const e of chars.values()) if (!(e.banT > 0) && profs.get(e.id)) test(e, 1, 'char');
  for (const n of NPCS) test(n, 1, 'npc');
  return best;
}
cv.addEventListener('pointerdown', e => {
  audioInit(); closeCtx();
  if (!started || P.dead || P.banned) return;
  const w = toWorld(e.clientX, e.clientY), h = pickAt(w.x, w.y);
  if (h?.kind === 'mon') { P.target = h.e.id; P.tx = null; fx.push({ k: 'ring', x: h.e.x, y: h.e.y, t: 0, life: 0.4, col: '#ff5a5a' }); }
  else if (h?.kind === 'char') openCtx(h.e, e.clientX, e.clientY);
  else if (h?.kind === 'npc') { sfx('click'); if (h.e.id === 'shop') openShop(); else if (h.e.id === 'gm') openBanList(); else wish(); }
  else { P.target = null; P.tx = clamp(w.x, BOUNDS.x0, BOUNDS.x1); P.ty = clamp(w.y, BOUNDS.y0, BOUNDS.y1); fx.push({ k: 'ring', x: P.tx, y: P.ty, t: 0, life: 0.4, col: '#ffffff' }); }
});
cv.addEventListener('pointermove', e => {
  if (!map) return;
  const w = toWorld(e.clientX, e.clientY); hover = started ? pickAt(w.x, w.y) : null;
  cv.style.cursor = hover ? 'pointer' : 'default';
});
let ctxEl = null;
function closeCtx() { if (ctxEl) { ctxEl.remove(); ctxEl = null; } }
function openCtx(e, x, y) {
  const p = profs.get(e.id); if (!p) return;
  closeCtx(); sfx('click');
  ctxEl = document.createElement('div'); ctxEl.className = 'ctx';
  ctxEl.innerHTML = `<b></b><small>Nível ${fmt(p.lv)} · gastou ${brl(p.sp)}</small><button class="btn hot sm" data-c="ban">Banir · ${fmt(banPrice(e))} Cash</button><button class="btn sm" data-c="inspect">Inspecionar</button>`;
  ctxEl.querySelector('b').textContent = p.n;
  document.body.append(ctxEl);
  ctxEl.style.left = clamp(x + 8, 8, innerWidth - ctxEl.offsetWidth - 8) + 'px';
  ctxEl.style.top = clamp(y + 8, 8, innerHeight - ctxEl.offsetHeight - 8) + 'px';
  ctxEl.addEventListener('click', ev => { const c = ev.target.closest('[data-c]')?.dataset.c; if (!c) return; closeCtx(); if (c === 'ban') requestBan(e.id); else { sfx('click'); openInspect(e.id); } });
}
addEventListener('keydown', e => {
  const typing = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';
  if (e.key === 'Escape') { closeCtx(); if (typing) e.target.blur(); else { const top = stack[stack.length - 1]; if (top && !top.locked) closeWin(top.id); } return; }
  if (typing || !started) return;
  if (e.key === 'Enter') { e.preventDefault(); $('#chatIn').focus(); return; }
  keys[e.key.toLowerCase()] = true;
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
$('#chatForm').addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('#chatIn'), text = inp.value.trim(); inp.value = ''; inp.blur();
  if (!text) return;
  if (text === '/ajuda') { for (const l of ['/ajuda: esta ajuda', '/online: quem está no mapa', 'Clique num monstro pra atacar, num jogador pra banir ou inspecionar.', 'Duende do Cash = loja. GM Ganancioso = banimentos. Poço = joga 100 Cash fora.']) chatLine('sys', '', l); return; }
  if (text === '/online') { chatLine('sys', '', 'Online: ' + [...profs.values()].map(p => p.n).join(', ')); return; }
  net.send({ t: 'say', text });
});
$('#btnRecharge').addEventListener('click', () => { sfx('click'); openRecharge(); });
$('#btnShop').addEventListener('click', () => { sfx('click'); openShop(); });
$('#menu').addEventListener('click', e => {
  const w = e.target.closest('[data-w]')?.dataset.w; if (!w) return; sfx('click');
  ({ inv: openInv, ban: openBanList, rank: openRank, ach: openAch, opt: openOptions })[w]();
});

// ---------------- title and start ----------------
$('#nameIn').value = S.name || 'Guerreiro_F2P';
$('#ccBtn').addEventListener('click', () => { audioInit(); cc.enterAfter = false; openCreator(false); });
$('#newForm').addEventListener('submit', e => {
  e.preventDefault(); audioInit();
  if (!S.lookDone) { openCreator(false); cc.enterAfter = true; return; }
  enter();
});
function enter() {
  const name = $('#nameIn').value.trim().replace(/\s+/g, '_');
  if (!/^[\p{L}\p{N}_.\-]{3,16}$/u.test(name)) return titleError('Use de 3 a 16 letras, números, _ . ou -');
  titleError('');
  const btn = $('#enterBtn'); btn.disabled = true; btn.textContent = 'Entrando…';
  const hello = { t: 'hello', name, token: S.token, look: S.look, lv: S.lv, sp: S.sp, g: myGear() };
  if (net.ready) net.send(hello); else pendingHello = hello;
}
function titleError(msg) {
  const el = $('#titleErr'); el.textContent = msg; el.hidden = !msg;
  const btn = $('#enterBtn'); btn.disabled = false; btn.textContent = 'Entrar no servidor';
}
function startGame() {
  if (started) return;
  started = true;
  $('#title').hidden = true; $('#hud').hidden = false;
  P.x = SPAWN_AT.x; P.y = SPAWN_AT.y; P.hp = stats().hp; P.pet = { x: P.x - 12, y: P.y };
  cam.x = P.x - VW / 2; cam.y = P.y - VH / 2;
  musicSync(); drawPortrait(); hud(); sendMe();
  chatLine('sys', '', `Bem-vindo ao P2W Online, ${S.name}!`);
  chatLine('sys', '', 'Monstros não dão EXP nem drop. Pra evoluir, fale com o Duende do Cash na praça.');
  chatLine('sys', '', 'Recarregar cash é grátis: o dinheiro é de mentira. Digite /ajuda no chat.');
  if (!net.online) chatLine('sys', '', 'Servidor não encontrado: modo offline, só você e os bots.');
}

// ---------------- update ----------------
let hudT = 0, saveT = 0, frameLast = performance.now();
function update(dt) {
  T += dt;
  if (started) {
    S.time += dt;
    if (S.buffs.xp > 0) S.buffs.xp = Math.max(0, S.buffs.xp - dt);
    if (S.buffs.drop > 0) S.buffs.drop = Math.max(0, S.buffs.drop - dt);
    updateMe(dt);
    if ((hudT -= dt) <= 0) { hudT = 0.2; hud(); }
    if ((saveT -= dt) <= 0) { saveT = 10; save(); }
  }
  const k = Math.min(1, dt * 10);
  for (const [id, e] of chars) {
    const d = Math.hypot(e.tx - e.x, e.ty - e.y); e.moving = d > 0.6;
    if (!(e.banT > 0)) { e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; }
    if (e.moving) e.walk += dt;
    e.atkT = Math.max(0, e.atkT - dt); e.flash = Math.max(0, e.flash - dt); e.sayT -= dt;
    if (e.banT > 0 && (e.banT -= dt) <= 0 && e.sn !== snapN) chars.delete(id);
    const p = profs.get(id);
    if (p?.g?.aura && Math.random() < dt * 10) fx.push({ k: 'spark', x: e.x + R(-8, 8), y: e.y - R(0, 10), vy: R(-30, -15), t: 0, life: R(0.5, 0.9), col: '#ffe08a' });
    if (p?.g?.pet) petFollow(e, dt);
  }
  if (P.banT > 0) P.banT -= dt;
  if (started && S.own.aura && Math.random() < dt * 10) fx.push({ k: 'spark', x: P.x + R(-8, 8), y: P.y - R(0, 10), vy: R(-30, -15), t: 0, life: R(0.5, 0.9), col: '#ffe08a' });
  if (started && S.inv['Galinha de Estimação']) petFollow(P, dt);
  for (const [id, m] of mons) {
    const d = Math.hypot(m.tx - m.x, m.ty - m.y); m.moving = d > 0.6;
    m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k;
    m.flash = Math.max(0, m.flash - dt); m.squash = Math.max(0, m.squash - dt * 6); m.lunge = Math.max(0, m.lunge - dt); m.spawnT = Math.max(0, m.spawnT - dt);
    if (m.dying > 0 && (m.dying -= dt) <= 0) mons.delete(id);
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt;
    if (f.k === 'coin' || f.k === 'poof') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.k === 'coin' ? 300 : 60) * dt; }
    if (f.k === 'spark') f.y += f.vy * dt;
    if (f.k === 'gm') {
      if (f.e && (f.e === P || chars.has(f.e.id))) { f.x = f.e.x; f.y = f.e.y; }
      if (!f.z && f.t >= 0.55) { f.z = 1; sfx('zap'); shake(5); if (f.e) f.e.flash = 0.25; }
      if (!f.s && f.t >= 0.75) { f.s = 1; sfx('ban'); }
    }
    if (f.t > f.life) fx.splice(i, 1);
  }
  shakeA = Math.max(0, shakeA - dt * 18);
  if (started) {
    const tx = P.x - VW / 2, ty = P.y - 8 - VH / 2, c = 1 - Math.exp(-dt * 6);
    cam.x += (tx - cam.x) * c; cam.y += (ty - cam.y) * c;
  } else { cam.x = MPW / 2 - VW / 2 + Math.sin(T * 0.12) * 90; cam.y = MPH / 2 - VH / 2 + Math.cos(T * 0.09) * 50; }
  cam.x = VW >= MPW ? (MPW - VW) / 2 : clamp(cam.x, 0, MPW - VW);
  cam.y = VH >= MPH ? (MPH - VH) / 2 : clamp(cam.y, 0, MPH - VH);
}
function petFollow(e, dt) {
  const tx = e.x - (e.f || 1) * 12, ty = e.y + 2, c = Math.min(1, dt * 4);
  e.pet.x += (tx - e.pet.x) * c; e.pet.y += (ty - e.pet.y) * c;
}

// ---------------- drawing ----------------
let OX = 0, OY = 0;
const sx = x => x * Z + OX, sy = y => y * Z + OY;
function shadow(x, y, r) { ctx.fillStyle = 'rgba(10,20,10,.28)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }
const WEAPONS = ['d103', 'd105', 'd106', 'd107'];
function drawChar(e, p, isMe) {
  const g = p.g || {}, gold = g.armor;
  let alpha = 1;
  if (e.banT > 0 && e.banT < 0.3) alpha = e.banT / 0.3;
  if (e.dead) alpha = 0.4;
  if (g.aura) {
    const r = 11 + Math.sin(T * 4) * 1.5, gr = ctx.createRadialGradient(e.x, e.y - 6, 1, e.x, e.y - 6, r);
    gr.addColorStop(0, 'rgba(255,214,90,.55)'); gr.addColorStop(1, 'rgba(255,214,90,0)');
    ctx.fillStyle = gr; ctx.fillRect(e.x - r, e.y - 6 - r, r * 2, r * 2);
  }
  shadow(e.x, e.y, 6);
  const bob = e.moving ? -Math.round(Math.abs(Math.sin(e.walk * 12)) * 1.5) : 0;
  let lean = 0, rot = 0.5;
  if (e.atkT > 0) {
    const t = 1 - e.atkT / 0.24;
    if (t < 0.2) { lean = -1; rot = 0.5 - t / 0.2 * 0.9; }
    else if (t < 0.55) { lean = 2; rot = -0.4 + (t - 0.2) / 0.35 * 2.4; }
    else { lean = 1; rot = 2 - (t - 0.55) / 0.45 * 1.5; }
  }
  const white = e.flash > 0;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.translate(Math.round(e.x + lean * (e.f || 1)), Math.round(e.y + bob)); ctx.scale(e.f || 1, 1);
  if (e.dead) ctx.rotate(-Math.PI / 2);
  ctx.drawImage(lookCanvas(p.look, white ? 'w' : gold ? 'g' : null), -8, -16);
  ctx.translate(4, -5); ctx.rotate(rot); ctx.scale(0.72, 0.72);
  ctx.drawImage(spr(WEAPONS[g.sw || 0], white ? 'w' : null), -8, -14);
  ctx.restore();
}
function drawPet(e) {
  const b = Math.round(Math.abs(Math.sin(T * 8)) * -1.5);
  shadow(e.pet.x, e.pet.y, 3.5);
  ctx.save(); ctx.translate(Math.round(e.pet.x), Math.round(e.pet.y + b)); ctx.scale(0.7 * (e.f || 1), 0.7);
  ctx.drawImage(spr('c150'), -8, -16); ctx.restore();
}
function drawMon(m) {
  const d = MON[m.type], sc = d.scale || 1;
  let sxv = 1, syv = 1, alpha = 1, oy = 0, lx = 0;
  if (m.spawnT > 0) { const t = 1 - m.spawnT / 0.3, s = 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); sxv = syv = Math.max(0.05, s); }
  if (m.dying > 0) { const t = 1 - m.dying / 0.35; sxv = 1 + t * 0.6; syv = Math.max(0.05, 1 - t * 0.75); alpha = 1 - t; }
  else {
    const br = Math.sin(T * 4 + m.ph); syv += br * 0.04; sxv -= br * 0.04;
    if (m.squash > 0) { syv -= 0.25 * m.squash; sxv += 0.25 * m.squash; }
  }
  if (d.fly) oy = -4 - Math.round(Math.sin(T * 6 + m.ph) * 2);
  else if (m.moving) oy = -Math.round(Math.abs(Math.sin(T * 11 + m.ph)) * 1.5);
  if (m.lunge > 0) { const t = 1 - m.lunge / 0.22; lx = (t < 0.3 ? -1 : 2.5) * (m.f || 1); }
  shadow(m.x, m.y, 5 * sc);
  const face = (m.f || 1) * (MON_FACES_LEFT[m.type] ? -1 : 1);
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(Math.round(m.x + lx), Math.round(m.y + oy)); ctx.scale(sxv * sc * face, syv * sc);
  ctx.drawImage(spr(d.ref, m.flash > 0 ? 'w' : null), -8, -16); ctx.restore();
  if (m.hp < m.max && !(m.dying > 0)) {
    const w = 14 * Math.min(sc, 2), x = Math.round(m.x - w / 2), y = Math.round(m.y - 17 * sc - 3 + oy);
    ctx.fillStyle = '#0b0712'; ctx.fillRect(x - 0.5, y - 0.5, w + 1, 3);
    ctx.fillStyle = d.boss ? '#ffcf3d' : '#ff5a5a'; ctx.fillRect(x, y, w * Math.max(0, m.hp / m.max), 2);
  }
}
function drawNpc(n) {
  shadow(n.x, n.y, 6);
  const bob = n.id === 'well' ? 0 : Math.round(Math.sin(T * 2 + n.x) * 0.6);
  ctx.drawImage(spr(n.ref), Math.round(n.x - 8), Math.round(n.y - 16 + bob));
}
function label(str, x, y, col, fs, font = 'KPixel') {
  ctx.font = `${fs}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, fs / 5); ctx.strokeStyle = 'rgba(11,7,18,.9)'; ctx.strokeText(str, x, y);
  ctx.fillStyle = col; ctx.fillText(str, x, y);
}
function bubble(txt, x, y) {
  const fs = Math.round(16 * DPR), lh = Math.round(14 * DPR), maxW = 170 * DPR, pad = 6 * DPR;
  ctx.font = `${fs}px KPixel`;
  const lines = []; let cur = '';
  for (const w of txt.split(' ')) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  const L = lines.slice(0, 3), w = Math.max(...L.map(l => ctx.measureText(l).width)) + pad * 2, h = L.length * lh + pad * 1.4;
  const bx = Math.round(x - w / 2), by = Math.round(y - h - 5 * DPR);
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#0b0712'; ctx.lineWidth = 2 * DPR;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 5 * DPR) : ctx.rect(bx, by, w, h);
  ctx.moveTo(x - 4 * DPR, by + h); ctx.lineTo(x, by + h + 5 * DPR); ctx.lineTo(x + 4 * DPR, by + h);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#20162f'; ctx.textAlign = 'center';
  L.forEach((l, i) => ctx.fillText(l, x, by + pad * 0.7 + (i + 1) * lh - 3 * DPR));
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#244a23'; ctx.fillRect(0, 0, W, H);
  if (!map) return;
  const shx = shakeA ? (Math.random() - 0.5) * shakeA * DPR * 2 : 0, shy = shakeA ? (Math.random() - 0.5) * shakeA * DPR * 2 : 0;
  OX = Math.round(-cam.x * Z + shx); OY = Math.round(-cam.y * Z + shy);
  ctx.setTransform(Z, 0, 0, Z, OX, OY);
  ctx.drawImage(ground, 0, 0);
  const x0 = cam.x - 30, x1 = cam.x + VW + 30, y0 = cam.y - 10, y1 = cam.y + VH + 50, list = [];
  for (const d of map.decor) if (d.x > x0 && d.x < x1 && d.y > y0 && d.y < y1) list.push({ y: d.y, d });
  for (const n of NPCS) list.push({ y: n.y, n });
  for (const m of mons.values()) list.push({ y: m.y, m });
  for (const e of chars.values()) { const p = profs.get(e.id); if (p) { list.push({ y: e.y, e, p }); if (p.g?.pet) list.push({ y: e.pet.y, pet: e }); } }
  if (started && !P.banned) { list.push({ y: P.y, e: P, p: myProf(), me: 1 }); if (S.inv['Galinha de Estimação']) list.push({ y: P.pet.y, pet: P }); }
  list.sort((a, b) => a.y - b.y);
  for (const o of list) {
    if (o.d) ctx.drawImage(spr(o.d.ref), o.d.x - 8, o.d.y - 16);
    else if (o.n) drawNpc(o.n);
    else if (o.m) drawMon(o.m);
    else if (o.pet) drawPet(o.pet);
    else drawChar(o.e, o.p, o.me);
  }
  for (const f of fx) {
    const a = 1 - f.t / f.life;
    if (f.k === 'ring') { ctx.strokeStyle = f.col; ctx.globalAlpha = a; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(f.x, f.y, 3 + f.t * 18, (3 + f.t * 18) * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    else if (f.k === 'coin') { ctx.globalAlpha = Math.min(1, a * 2); ctx.drawImage(spr('t93'), f.x - 4, f.y - 4, 8, 8); ctx.globalAlpha = 1; }
    else if (f.k === 'spark') { ctx.globalAlpha = a; ctx.fillStyle = f.col; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); ctx.globalAlpha = 1; }
    else if (f.k === 'poof') { ctx.globalAlpha = a; ctx.fillStyle = '#e8e4ee'; const s = 2 + (1 - a) * 2; ctx.fillRect(f.x - s / 2, f.y - s / 2, s, s); ctx.globalAlpha = 1; }
    else if (f.k === 'lvl') {
      const e = f.e, gr = ctx.createLinearGradient(0, e.y - 46, 0, e.y);
      gr.addColorStop(0, 'rgba(255,230,120,0)'); gr.addColorStop(1, `rgba(255,230,120,${0.55 * a})`);
      ctx.fillStyle = gr; ctx.fillRect(e.x - 7, e.y - 46, 14, 46);
    } else if (f.k === 'gm') {
      const t = f.t, drop = t < 0.4 ? 1 - Math.pow(1 - t / 0.4, 3) : 1, rise = t > 1.8 ? (t - 1.8) / 0.6 : 0;
      const gy = f.y - 62 + drop * 34 - rise * 40;
      ctx.globalAlpha = 1 - rise; ctx.drawImage(spr('c37'), Math.round(f.x - 8), Math.round(gy - 16)); ctx.globalAlpha = 1;
      if (t > 0.55 && t < 0.8) {
        ctx.strokeStyle = Math.random() < 0.5 ? '#fff9c4' : '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath();
        let lx = f.x, ly = gy; ctx.moveTo(lx, ly);
        while (ly < f.y - 6) { ly = Math.min(f.y - 6, ly + R(4, 7)); lx = f.x + R(-4, 4); ctx.lineTo(lx, ly); }
        ctx.stroke(); ctx.globalAlpha = 0.25; ctx.lineWidth = 5; ctx.strokeStyle = '#ffe08a'; ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
  }
  // screen-space text
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const NF = Math.round(16 * DPR);
  for (const n of NPCS) label(n.n, sx(n.x), sy(n.y - 18), '#ffe08a', NF);
  for (const o of list) {
    if (!o.e) continue;
    const e = o.e, p = o.p, g = p.g || {}, x = sx(e.x), y = sy(e.y - 18);
    if (e.banT > 0 && e.banT < 0.3) continue;
    const title = g.title ? '[BALEIA]' : !p.sp ? '[F2P]' : g.vip ? '[VIP]' : '';
    const col = g.vip ? '#ffcf3d' : o.me ? '#ffffff' : '#e9e1ff';
    label(p.n, x, y, col, NF);
    let top = y - NF;
    if (title) { label(title, x, top + 2 * DPR, g.title ? '#ffcf3d' : g.vip ? '#7ff0ff' : '#a99cc4', Math.round(13 * DPR)); top -= 13 * DPR; }
    if (e.sayT > 0 && e.say) bubble(e.say, x, top + 4 * DPR);
  }
  if (hover?.kind === 'mon' || P.target) {
    const m = hover?.kind === 'mon' ? hover.e : mons.get(P.target);
    if (m && !(m.dying > 0)) label(MON[m.type].n, sx(m.x), sy(m.y - 18 * scaleOf(m) - 5), MON[m.type].boss ? '#ffcf3d' : '#ffb0b0', Math.round(14 * DPR));
  }
  for (const f of fx) {
    if (f.k === 'txt' && f.t >= 0) {
      const t = f.t / f.life, rise = 1 - Math.pow(1 - t, 3);
      ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      label(f.txt, sx(f.x), sy(f.y - rise * 20), f.col, Math.round(13 * DPR * f.sc), 'KSquare');
      ctx.globalAlpha = 1;
    } else if (f.k === 'gm' && f.t > 0.75) {
      const t = f.t - 0.75, s = t < 0.15 ? 2.4 - t / 0.15 * 1.4 : 1, a = f.t > 2.0 ? Math.max(0, 1 - (f.t - 2.0) / 0.4) : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(sx(f.x), sy(f.y - 10)); ctx.rotate(-0.18); ctx.scale(s, s);
      ctx.font = `${Math.round(18 * DPR)}px KSquare`; ctx.textAlign = 'center';
      const w = ctx.measureText('BANIDO').width + 14 * DPR;
      ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 3 * DPR; ctx.strokeRect(-w / 2, -16 * DPR, w, 22 * DPR);
      ctx.fillStyle = '#ff3b3b'; ctx.fillText('BANIDO', 0, 0); ctx.restore();
    }
  }
}

// ---------------- loop ----------------
let lastDraw = 0;
const DEV = location.hash === '#dev';
function frame(now) {
  requestAnimationFrame(frame);
  if (now - lastDraw < 15.5) return;           // cap near 60 FPS
  lastDraw = now;
  // Late frames catch up in small steps, so a slow PC doesn't play in slow motion.
  let left = Math.min(0.5, (now - frameLast) / 1000); frameLast = now;
  while (left > 0) {
    let dt = Math.min(0.05, left); left -= dt;
    if (hitstop > 0) { hitstop -= dt; dt = 0; }
    update(dt);
  }
  draw();
  if (!started && !$('#title').hidden) drawLookPreview($('#titlePrev'), S.look);
  const prev = document.getElementById('ccPrev'); if (prev) drawLookPreview(prev, cc.look.join('-'), started && S.own.armor);
}
if (location.hash === '#dev') window.P2WDEV = { P, mons, chars, profs, fx, keys, state: () => S, step(sec) { for (let t = 0; t < sec; t += 0.05) update(0.05); draw(); }, get started() { return started; }, get myId() { return myId; } };
Promise.all([loadImages(), document.fonts.load('16px KPixel'), document.fonts.load('16px KSquare')]).catch(() => {}).then(() => {
  if (S.lookDone) $('#ccBtn').textContent = 'Mudar visual';
  connect();
  requestAnimationFrame(frame);
});
}
