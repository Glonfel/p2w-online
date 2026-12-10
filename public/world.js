// P2W Online: the shared world. Runs on the server (server.js) and, when there is
// no server, inside the browser as offline mode. It owns players, bots, monsters,
// chat, bans and the spenders ranking. Players report their own position, damage,
// level and spending (the cash is free anyway, so there is nothing to cheat).
(function (root) {
'use strict';

const TILE = 16, MW = 48, MH = 32;
const BOUNDS = { x0: 36, x1: MW * TILE - 36, y0: 44, y1: (MH - 1) * TILE };
const SPAWN_AT = { x: 24 * TILE, y: 16 * TILE + 15 };
const PLAZA = { x0: 18, y0: 11, x1: 29, y1: 20 };

const MON = {
  galinha:  { n: 'Galinha Inútil',    ref: 'c150', hp: 30,   dmg: 3,  spd: 20 },
  cogumelo: { n: 'Cogumelo Sem Drop', ref: 'c13',  hp: 45,   dmg: 4,  spd: 12 },
  coelho:   { n: 'Coelho F2P',        ref: 'c177', hp: 25,   dmg: 2,  spd: 32 },
  gosma:    { n: 'Gosma Grátis',      ref: 'd108', hp: 60,   dmg: 5,  spd: 15 },
  rato:     { n: 'Rato do Servidor',  ref: 'd123', hp: 35,   dmg: 4,  spd: 28 },
  morcego:  { n: 'Morcego do Lag',    ref: 'd120', hp: 40,   dmg: 5,  spd: 26, fly: 1 },
  javali:   { n: 'Javali Caloteiro',  ref: 'c160', hp: 140,  dmg: 9,  spd: 22 },
  rei:      { n: 'Rei Galinha',       ref: 'c150', hp: 2500, dmg: 14, spd: 18, scale: 2.5, boss: 1 },
};
const SPAWN_LIST = ['galinha', 'galinha', 'galinha', 'cogumelo', 'cogumelo', 'coelho', 'coelho', 'gosma', 'gosma',
  'rato', 'rato', 'morcego', 'morcego', 'javali', 'javali', 'galinha', 'coelho', 'cogumelo'];

// A look is "head-body-feet-headColour-bodyColour-feetColour-skin": three of Tiny
// Dungeon's 12 people cut at the same rows (kitbash), each part recoloured.
const PARTS = 12, COLOURS = 11, SKINS = 6, EXTRAS = 6, DEFAULT_LOOK = '7-7-7-0-0-0-0-0';
const whole = (i, x = 0) => `${i}-${i}-${i}-0-0-0-0-${x}`;
function validLook(s) {
  const a = String(s || '').split('-');
  if (a.length !== 8 || !a.every(x => /^\d{1,2}$/.test(x))) return false;
  const n = a.map(Number);
  return n[0] < PARTS && n[1] < PARTS && n[2] < PARTS && n[3] < COLOURS && n[4] < COLOURS && n[5] < COLOURS && n[6] < SKINS && n[7] < EXTRAS;
}
function randomLook() {
  const p = () => Math.floor(Math.random() * PARTS), c = () => (Math.random() < 0.5 ? 0 : Math.floor(Math.random() * COLOURS));
  return [p(), p(), p(), c(), c(), c(), Math.random() < 0.6 ? 0 : Math.floor(Math.random() * SKINS),
    Math.random() < 0.6 ? 0 : 1 + Math.floor(Math.random() * (EXTRAS - 2))].join('-');
}

const BOTS0 = [
  { n: 'xX_Baleia_Xx', look: whole(5, 5), sp: 8500000, whale: 1 },
  { n: 'CartaoDaMae', look: whole(8), sp: 1230000 },
  { n: 'VIP_Supremo', look: whole(3, 1), sp: 745000 },
  { n: 'TioDoPix', look: whole(2, 2), sp: 99990 },
  { n: 'Paguei2Vezes', look: whole(0), sp: 21000 },
  { n: 'Cansado_de_Upar', look: whole(11), sp: 4990 },
  { n: 'SoVimPeloEvento', look: whole(4), sp: 499 },
  { n: 'Noob_F2P', look: whole(1), sp: 0 },
  { n: 'GalinhaSlayer', look: whole(9), sp: 0 },
  { n: 'ReembolsoJa', look: whole(10), sp: 0 },
];
const NAME_A = ['Noob', 'F2P', 'Pobre', 'Gratis', 'SemCash', 'Iniciante', 'Farmador', 'Sofredor', 'Esperancoso', 'Tranquilo'];
const NAME_B = ['Raiz', 'BR', '123', '_Xx', 'Feliz', 'Triste', '2009', 'Pro', 'daSilva', 'Jr'];

const AMBIENT = [
  'alguém sabe onde upa nesse jogo?', 'matei 300 galinhas e continuo nível 1 kkkkkk', 'vendo nada, aceito cash',
  'pai, me empresta o cartão rapidinho', 'o jogo é super balanceado, é só todo mundo pagar',
  'patch novo: agora os monstros dão MENOS zero de EXP', 'LF party pra não ganhar nada juntos',
  'comprei boost de EXP e ganhei 0 x10', 'testei 4 anos, o drop rate é 0% mesmo', 'quem quer trocar 1 nada por 2 nadas?',
  'minha mãe achou a fatura, se eu sumir já sabem', 'alguém tem cupom de desconto?', 'bom dia só pra quem tem cash',
  'o duende do cash me deu bom dia, me emocionei', 'tô farmando por esporte mesmo', 'a galinha me matou de novo...',
  'se eu recarregar 5 reais eu viro gente?', 'dizem que tem um drop lendário. é mentira.',
  'abri 80 caixas, vieram 80 poções vazias', 'qual a melhor build? cartão de crédito', 'vendo conta nível 1 full nada',
  'o GM ganancioso tá online, cuidado', 'quanto custa o evento de natal?', 'minha espada custou um salário mínimo',
  'meu sonho é ver um drop', 'alguém viu o Rei Galinha? quero não ganhar nada dele',
  'esse servidor é muito justo, paguei e ganhei', 'o poço dos desejos nunca realizou nenhum desejo meu',
];
const WHALE_TALK = [
  'kkkkk olha os F2P batendo em galinha', 'comprei o servidor ontem, hoje compro o GM', 'minha espada custou um carro popular',
  'quem quiser ser banido é só me chamar', 'acabei de recarregar mais um pouquinho', 'F2P devia pagar pra respirar perto de mim',
];
const TAUNT = ['olha o {n} F2P batendo em galinha kkkkk', '{n}, recarrega aí, tá feio', '{n} ainda não comprou nada? coragem',
  '{n} farmando há horas por 0 de EXP, respeito'];
const GREET = ['bem-vindo {n}, já recarregou?', 'mais um F2P chegou', 'eae {n}, o cash é na praça', 'salve {n}! a loja é com o duende'];
const REPLIES = [
  [/ban/i, ['não me bane pfv, eu tenho família', 'banir é coisa de rico', 'o GM só bane quem merece... digo, quem paga']],
  [/cash|recarg|pag/i, ['recarrega que passa', 'cash é vida', 'o cash é grátis, para de chorar']],
  [/drop/i, ['drop? que drop kkkk', 'aqui nada dropa, nem a pressão']],
  [/exp|upar|upa|level|n[ií]vel/i, ['upar? só no cartão', 'EXP é lenda urbana', 'compra o pergaminho, ué']],
  [/^(oi|ol[aá]|eae|salve|opa)/i, ['eae', 'salve, tem cash?', 'oi, me empresta 10 de cash?']],
];
const FILLER = ['kkkkk', 'verdade', 'compra cash', 'F2P falando...', 'ninguém liga, recarrega', 'isso aí'];
const REASONS = ['olhou feio pra um cliente VIP', 'ser F2P em horário nobre', 'matou a galinha de um pagante',
  'suspeita de diversão sem pagar', 'pedido de um jogador premium', 'andar devagar demais',
  'existir no mesmo mapa que gente rica', 'usar a palavra "grátis"', 'achar que dava pra upar matando monstro',
  'não ter comprado o passe de batalha', 'respirar sem VIP'];
const BAN_REACT = ['o {by} baniu o {n} kkkkkk', 'F no chat pro {n}', 'corre que o {by} tá com o martelo',
  'por favor não me bane, eu sou só um bot... digo, jogador', 'RIP {n}', 'isso que dá não ter cash'];
const BUY_REACT = ['{n} comprou {i}, baleia detectada', 'me adota {n}', 'ostentação', '{n} tá podendo',
  'quanto custou isso?? deixa, não quero saber'];
const PAY_REACT = ['{n} tá rico', 'a mãe do {n} vai amar a fatura', 'me passa 1 real {n}', 'o duende do cash sorriu agora'];
const RAGE = ['kkkkk {n} achou que ia me passar? acabei de recarregar {amt}', '{n}, isso aqui é troco pra mim. +{amt}',
  'para {n}, eu vendo meu carro se precisar. +{amt}'];

const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const brl = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lvOf = sp => 1 + Math.floor(Math.sqrt(sp / 100));

// ---------- the map: same seed, same map on every machine ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function makeMap(seed) {
  const r = rng(seed), dirt = new Uint8Array(MW * MH), grass = new Uint8Array(MW * MH), decor = [];
  const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) dirt[y * MW + x] = 1; };
  box(PLAZA.x0, PLAZA.y0, PLAZA.x1, PLAZA.y1); box(3, 15, 44, 17); box(23, 3, 25, 28);
  for (let i = 0; i < MW * MH; i++) { const v = r(); grass[i] = v < 0.05 ? 2 : v < 0.17 ? 1 : 0; }
  const used = new Set(), at = (x, y, ref) => { used.add(y * MW + x); decor.push({ ref, x: x * TILE + 8, y: y * TILE + 15 }); };
  // Whole trees only: Tiny Town 3 and 4 are pine tops without a trunk and look hollow on their own.
  // The border draws from the first six (mostly green); the scattered ones use all eight.
  const TREES = ['t16', 't28', 't5', 't16', 't28', 't15', 't27', 't5'];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++)
    if (x < 2 || y < 2 || x >= MW - 2 || y >= MH - 1) at(x, y, TREES[Math.floor(r() * 6)]);
  const nearDirt = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (dirt[(y + j) * MW + x + i]) return true; return false; };
  for (let n = 0, tries = 0; n < 46 && tries < 900; tries++) {
    const x = 3 + Math.floor(r() * 42), y = 3 + Math.floor(r() * 26);
    if (nearDirt(x, y) || used.has(y * MW + x) || (x > PLAZA.x0 - 3 && x < PLAZA.x1 + 3 && y > PLAZA.y0 - 3 && y < PLAZA.y1 + 3)) continue;
    at(x, y, TREES[Math.floor(r() * TREES.length)]); n++;
  }
  for (let n = 0, tries = 0; n < 34 && tries < 900; tries++) {
    const x = 3 + Math.floor(r() * 42), y = 3 + Math.floor(r() * 26);
    if (dirt[y * MW + x] || used.has(y * MW + x)) continue;
    at(x, y, r() < 0.5 ? 't17' : 't29'); n++;
  }
  decor.sort((a, b) => a.y - b.y);
  return { seed, dirt, grass, decor };
}
function spawnPoint(map) {
  for (let i = 0; i < 300; i++) {
    const x = 4 + Math.floor(Math.random() * 40), y = 4 + Math.floor(Math.random() * 24);
    if (map.dirt[y * MW + x]) continue;
    if (Math.hypot(x - 23.5, y - 15.5) < 10) continue;
    return { x: x * TILE + 8, y: y * TILE + 14 };
  }
  return { x: 6 * TILE, y: 6 * TILE };
}
function cleanName(s) {
  s = String(s || '').trim().replace(/\s+/g, '_');
  return /^[\p{L}\p{N}_.\-]{3,16}$/u.test(s) ? s : null;
}
function cleanText(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80); }
function cleanGear(g) {
  g = g || {};
  return { armor: !!g.armor, sw: Math.max(0, Math.min(3, g.sw | 0)), aura: !!g.aura, title: !!g.title, vip: !!g.vip, pet: !!g.pet };
}
const num = (v, max) => Math.max(0, Math.min(max, Math.floor(+v) || 0));

const MAX_NAMES = 20000;   // names ever reserved; keeps data.json small on a public server

class World {
  constructor(o = {}) {
    const d = o.data || {};
    this.seed = o.seed ?? (Math.random() * 2 ** 31) | 0;
    this.map = makeMap(this.seed);
    this.t = 0; this.q = []; this.nid = 1;
    this.chars = new Map(); this.mons = new Map(); this.sessions = new Set();
    this.names = d.names || {};       // lower-case name -> token that owns it
    this.rank = d.rank || {};         // player name -> {sp, lv, bans, ban}
    this.whale = Object.assign({ sp: 8500000, rage: 0, banned: false }, d.whale || {});
    this.dirty = true; this.rosterAt = 0;
    this.next = { chat: 5, pay: 30, boss: 150, rival: 2 };
    for (const b of BOTS0) if (!(b.whale && this.whale.banned)) this.addBot(b);
    for (const k of SPAWN_LIST) this.spawnMon(k);
  }
  dump() { return { names: this.names, rank: this.rank, whale: this.whale }; }
  later(s, fn) { this.q.push({ at: this.t + s, fn }); }

  // ---------- sending ----------
  bcast(m) { for (const s of this.sessions) s.send(m); }
  chat(k, who, text, id) { this.bcast({ t: 'chat', k, who, text, id }); }
  sys(text) { this.chat('sys', '', text); }
  gm(text) { this.chat('gm', 'GM Ganancioso', text); }
  say(c, text) { if (c && this.chars.has(c.id)) this.chat('say', c.n, text, c.id); }
  randomBot(f) { const l = [...this.chars.values()].filter(c => c.k === 'b' && !c.banning && (!f || f(c))); return l.length ? pick(l) : null; }
  players() { return [...this.chars.values()].filter(c => c.k === 'p'); }

  // ---------- bots and monsters ----------
  addBot(b) {
    const sp = b.sp ?? 0, p = spawnPoint(this.map);
    const c = { id: this.nid++, k: 'b', n: b.n, look: b.look, x: p.x, y: p.y, f: 1, a: 0, sp: b.whale ? this.whale.sp : sp,
      whale: !!b.whale, tx: null, ty: 0, tt: R(0, 3), target: null, cd: 0 };
    c.lv = lvOf(c.sp);
    c.g = c.whale ? { armor: true, sw: 3, aura: true, title: true, vip: true, pet: false }
      : { armor: false, sw: c.sp >= 500000 ? 2 : c.sp > 0 ? 1 : 0, aura: false, title: false, vip: c.sp >= 500000, pet: false };
    this.chars.set(c.id, c); this.dirty = true; return c;
  }
  newBot() {
    let n; do n = pick(NAME_A) + pick(NAME_B); while ([...this.chars.values()].some(c => c.n === n));
    const c = this.addBot({ n, look: randomLook(), sp: Math.random() < 0.6 ? 0 : pick([499, 2490, 9990]) });
    this.sys(`${n} entrou no jogo.`);
    return c;
  }
  spawnMon(type, at) {
    const def = MON[type], p = at || spawnPoint(this.map);
    const m = { id: this.nid++, type, x: p.x, y: p.y, hx: p.x, hy: p.y, hp: def.hp, max: def.hp, a: 0, aggro: null, cd: 0, tx: null, ty: 0, tt: R(0, 3) };
    this.mons.set(m.id, m); return m;
  }
  move(e, tx, ty, spd, dt) {
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    if (d < 0.5) return 0;
    const s = Math.min(d, spd * dt); e.x += dx / d * s; e.y += dy / d * s;
    if (Math.abs(dx) > 0.5) e.f = dx < 0 ? -1 : 1;
    return d - s;
  }
  hitMon(m, dmg, by, crit) {
    if (!this.mons.has(m.id)) return;
    m.hp -= dmg; m.aggro = by.id;
    this.bcast({ t: 'hit', mid: m.id, by: by.id, dmg, crit: !!crit });
    if (m.hp <= 0) {
      this.mons.delete(m.id);
      this.bcast({ t: 'die', mid: m.id, by: by.id, type: m.type });
      if (MON[m.type].boss) this.sys(`${by.n} derrotou o Rei Galinha e ganhou: absolutamente nada!`);
      else this.later(R(5, 9), () => this.spawnMon(m.type));
      for (const c of this.chars.values()) if (c.target === m.id) c.target = null;
    }
  }

  // ---------- connections ----------
  connect(send, close) {
    const s = { send, close: close || (() => {}), id: null, last: Date.now(), lastSay: 0, lastBuy: 0, lastBan: 0 };
    this.sessions.add(s);
    send({ t: 'hi', seed: this.seed, online: this.players().length });
    send(this.roster());
    return s;
  }
  drop(s) {
    if (!this.sessions.delete(s)) return;
    const c = s.id && this.chars.get(s.id);
    if (c) { this.chars.delete(c.id); this.dirty = true; this.sys(`${c.n} saiu do jogo.`); this.release(c.id); }
  }
  release(id) { for (const m of this.mons.values()) if (m.aggro === id) m.aggro = null; }
  recv(s, m) {
    s.last = Date.now();
    if (m.t === 'hello') return this.hello(s, m);
    const c = s.id && this.chars.get(s.id);
    if (!c) return;
    const banned = c.ban > Date.now();
    switch (m.t) {
      case 'pos':
        if (banned || c.banning || c.dead) return;
        c.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, +m.x || 0)); c.y = Math.max(BOUNDS.y0, Math.min(BOUNDS.y1, +m.y || 0));
        c.f = m.f < 0 ? -1 : 1; c.a = num(m.a, 1e9); break;
      case 'me': {
        const lv = num(m.lv, 1e6) || 1, sp = num(m.sp, 1e12);
        c.lv = lv; c.sp = sp; c.g = cleanGear(m.g); if (validLook(m.look)) c.look = m.look; this.dirty = true;
        const r = this.rank[c.n] ||= { sp: 0, lv: 1, bans: 0, ban: 0 }; r.sp = sp; r.lv = lv; break;
      }
      case 'say': {
        const text = cleanText(m.text);
        if (!text || Date.now() - s.lastSay < 700) return;
        s.lastSay = Date.now();
        if (banned) return s.send({ t: 'chat', k: 'gm', who: 'GM Ganancioso', text: 'Banido não fala. Pague o recurso.' });
        this.say(c, text); this.reply(c, text); break;
      }
      case 'hit': {
        const mon = this.mons.get(m.mid);
        if (!mon || banned || c.dead || dist(c, mon) > 60) return;
        this.hitMon(mon, Math.max(1, Math.min(999999, num(m.dmg, 999999))), c, m.crit); break;
      }
      case 'dead': c.dead = true; this.release(c.id); break;
      case 'alive': c.dead = false; c.x = SPAWN_AT.x; c.y = SPAWN_AT.y; break;
      case 'ban': {
        const t = this.chars.get(m.id);
        if (!t || t === c || banned || t.banning || t.ban > Date.now()) return;
        if (Date.now() - s.lastBan < 4000) return s.send({ t: 'chat', k: 'gm', who: 'GM Ganancioso', text: 'Calma, ainda estou contando o dinheiro do último ban. Esse Cash ficou de gorjeta.' });
        s.lastBan = Date.now(); this.ban(t, c); break;
      }
      case 'appeal': if (banned) this.unban(c, 'paid'); break;
      case 'buy': {
        if (Date.now() - s.lastBuy < 400) return; s.lastBuy = Date.now();
        const item = cleanText(m.item).slice(0, 40); if (!item) return;
        this.chat('buy', '', `${c.n} comprou ${item}!`);
        if (Math.random() < 0.6) { const b = this.randomBot(); this.later(R(1, 3), () => this.say(b, fill(pick(BUY_REACT), { n: c.n, i: item }))); }
        break;
      }
      case 'pay': {
        if (Date.now() - s.lastBuy < 400) return; s.lastBuy = Date.now();
        const amt = num(m.c, 1e10); if (!amt) return;
        this.chat('buy', '', `${c.n} recarregou ${brl(amt)}. Obrigado pela preferência!`);
        if (Math.random() < 0.5) { const b = this.randomBot(); this.later(R(1, 3), () => this.say(b, fill(pick(PAY_REACT), { n: c.n }))); }
        break;
      }
      case 'rank': s.send({ t: 'rank', list: this.ranking() }); break;
    }
  }
  hello(s, m) {
    if (s.id) return;
    const name = cleanName(m.name), token = String(m.token || '').slice(0, 64);
    if (!name) return s.send({ t: 'err', msg: 'Nome inválido: use de 3 a 16 letras, números, _ . ou -' });
    if (token.length < 16) return s.send({ t: 'err', msg: 'Erro de sessão. Recarregue a página.' });
    const low = name.toLowerCase();
    if (BOTS0.some(b => b.n.toLowerCase() === low) || [...this.chars.values()].some(c => c.k === 'b' && c.n.toLowerCase() === low))
      return s.send({ t: 'err', msg: 'Esse nome já é de outro jogador. Escolha outro.' });
    if (this.names[low] && this.names[low] !== token) return s.send({ t: 'err', msg: 'Esse nome já tem dono. Escolha outro.' });
    if (!this.names[low] && Object.keys(this.names).length >= MAX_NAMES) return s.send({ t: 'err', msg: 'O servidor não aceita nomes novos agora. Use um nome que você já tinha.' });
    this.names[low] = token;
    for (const old of this.players()) if (old.n.toLowerCase() === low) { old.sess.send({ t: 'kicked' }); old.sess.close(); this.drop(old.sess); }
    const r = this.rank[name] ||= { sp: 0, lv: 1, bans: 0, ban: 0 };
    const c = { id: this.nid++, k: 'p', n: name, look: validLook(m.look) ? m.look : DEFAULT_LOOK, x: SPAWN_AT.x, y: SPAWN_AT.y, f: 1, a: 0,
      lv: num(m.lv, 1e6) || 1, sp: num(m.sp, 1e12), g: cleanGear(m.g), bans: r.bans, ban: r.ban || 0, dead: false, sess: s };
    r.sp = c.sp; r.lv = c.lv;
    this.chars.set(c.id, c); s.id = c.id; this.dirty = true;
    s.send({ t: 'welcome', id: c.id, name, seed: this.seed });
    if (c.ban > Date.now()) s.send({ t: 'banned', by: 'GM Ganancioso', reason: 'tentou fugir do banimento saindo do jogo', secs: Math.ceil((c.ban - Date.now()) / 1000) });
    this.sys(`${name} entrou no jogo.`);
    if (Math.random() < 0.5) { const b = this.randomBot(); this.later(R(2, 5), () => this.say(b, fill(pick(GREET), { n: name }))); }
  }
  reply(c, text) {
    if (/\bgm\b/i.test(text)) return this.later(R(1, 2), () => this.gm('Fale comigo depois de recarregar.'));
    const hit = REPLIES.find(([re]) => re.test(text));
    if (!hit && Math.random() > 0.3) return;
    const b = this.randomBot(); if (!b) return;
    this.later(R(1, 3), () => this.say(b, pick(hit ? hit[1] : FILLER)));
  }

  // ---------- bans ----------
  ban(t, by) {
    t.banning = true;
    const reason = pick(REASONS);
    this.bcast({ t: 'banfx', id: t.id, by: by.id });
    this.later(1.7, () => {
      t.banning = false;
      if (!this.chars.has(t.id)) return;
      this.gm(`${t.n} foi banido por ${by.n}. Motivo: ${reason}.`);
      if (t.k === 'b') {
        this.chars.delete(t.id);
        if (t.whale) { this.whale.banned = true; this.sys(`A BALEIA FOI BANIDA. O servidor está em choque.`); }
        else this.later(R(8, 16), () => this.newBot());
      } else {
        t.ban = Date.now() + 180000; (this.rank[t.n] ||= { sp: 0, lv: 1, bans: 0, ban: 0 }).ban = t.ban;
        t.sess.send({ t: 'banned', by: by.n, reason, secs: 180 }); this.release(t.id);
      }
      this.dirty = true;
      if (by.k === 'p') {
        by.bans++; (this.rank[by.n] ||= { sp: 0, lv: 1, bans: 0, ban: 0 }).bans = by.bans;
        by.sess.send({ t: 'banok', n: t.n, whale: !!t.whale });
        this.whaleWatch(by);
      }
      const b = this.randomBot(x => x !== by);
      if (b) this.later(R(1, 2.5), () => this.say(b, fill(pick(BAN_REACT), { n: t.n, by: by.n })));
    });
  }
  unban(c, how) {
    c.ban = 0; if (this.rank[c.n]) this.rank[c.n].ban = 0;
    c.x = SPAWN_AT.x; c.y = SPAWN_AT.y; this.dirty = true;
    c.sess.send({ t: 'unbanned', how });
    this.sys(how === 'paid' ? `${c.n} pagou o recurso e foi desbanido. A justiça funciona!` : `${c.n} cumpriu a pena e voltou.`);
  }
  whaleOnline() { return [...this.chars.values()].find(c => c.whale) || null; }
  whaleWatch(p) {
    if (p.bans < 3 || p.warned || !this.whaleOnline()) return;
    p.warned = true;
    this.later(2, () => this.say(this.whaleOnline(), `${p.n}, para de banir meus amigos.`));
    this.later(14, () => this.say(this.whaleOnline(), `última chance, ${p.n}. eu também tenho martelo.`));
    this.later(26, () => {
      const w = this.whaleOnline();
      if (w && this.chars.has(p.id) && !(p.ban > Date.now()) && !p.banning) this.ban(p, w);
    });
  }
  ranking() {
    const out = [], online = new Set();
    for (const c of this.chars.values()) { online.add(c.n); if (c.k === 'b') out.push({ n: c.n, sp: c.sp, lv: c.lv, on: 1, ban: 0 }); }
    if (this.whale.banned) out.push({ n: 'xX_Baleia_Xx', sp: this.whale.sp, lv: lvOf(this.whale.sp), on: 0, ban: 1 });
    for (const [n, r] of Object.entries(this.rank)) out.push({ n, sp: r.sp, lv: r.lv, on: online.has(n) ? 1 : 0, ban: r.ban > Date.now() ? 1 : 0, pl: 1 });
    return out.sort((a, b) => b.sp - a.sp).slice(0, 60);
  }
  roster() {
    const c = [];
    for (const ch of this.chars.values()) c.push({ id: ch.id, n: ch.n, look: ch.look, lv: ch.lv, sp: ch.sp, g: ch.g, k: ch.k });
    return { t: 'r', c };
  }

  // ---------- the clock ----------
  tick(dt) {
    this.t += dt;
    const now = Date.now();
    if (this.q.length) { const due = this.q.filter(e => e.at <= this.t); this.q = this.q.filter(e => e.at > this.t); for (const e of due) e.fn(); }
    for (const s of this.sessions) if (now - s.last > 100000) { s.close(); this.drop(s); }
    for (const c of this.players()) if (c.ban && c.ban <= now) this.unban(c, 'time');

    for (const m of this.mons.values()) {
      const def = MON[m.type];
      if (m.aggro) {
        const c = this.chars.get(m.aggro);
        if (!c || c.dead || c.banning || c.ban > now || dist(c, m) > 220) m.aggro = null;
        else {
          if (dist(c, m) > 12) this.move(m, c.x, c.y, def.spd * 1.5, dt);
          else if ((m.cd -= dt) <= 0) { m.cd = 1.3; m.a++; if (c.k === 'p') c.sess.send({ t: 'hurt', dmg: def.dmg, mid: m.id }); }
          continue;
        }
      }
      if (m.tx == null) {
        if ((m.tt -= dt) <= 0) { m.tx = m.hx + R(-40, 40); m.ty = m.hy + R(-30, 30);
          m.tx = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, m.tx)); m.ty = Math.max(BOUNDS.y0, Math.min(BOUNDS.y1, m.ty)); }
      } else if (this.move(m, m.tx, m.ty, def.spd, dt) <= 0.5) { m.tx = null; m.tt = R(1, 3.5); }
    }

    for (const c of this.chars.values()) {
      if (c.k !== 'b' || c.banning) continue;
      if (c.target) {
        const m = this.mons.get(c.target);
        if (!m) { c.target = null; c.tt = R(1, 3); continue; }
        if (dist(c, m) > 14) this.move(c, m.x, m.y, 40, dt);
        else if ((c.cd -= dt) <= 0) { c.cd = R(0.8, 1.2); c.a++; this.hitMon(m, Math.round(R(6, 14)) + (c.whale ? 400 : 0), c); }
        continue;
      }
      if (c.tx != null) { if (this.move(c, c.tx, c.ty, 36, dt) <= 0.5) { c.tx = null; c.tt = R(1, 4); } }
      else if ((c.tt -= dt) <= 0) {
        if (Math.random() < 0.4) {
          let best = null, bd = 150;
          for (const m of this.mons.values()) { const d = dist(c, m); if (d < bd && !MON[m.type].boss) { bd = d; best = m; } }
          if (best) { c.target = best.id; continue; }
        }
        const p = Math.random() < 0.3 ? { x: SPAWN_AT.x + R(-80, 80), y: SPAWN_AT.y + R(-50, 50) } : spawnPoint(this.map);
        c.tx = p.x; c.ty = p.y;
      }
    }

    if ((this.next.chat -= dt) <= 0) {
      this.next.chat = R(6, 12);
      const f2p = this.players().filter(p => !p.sp);
      const b = this.randomBot();
      if (b) this.say(b, f2p.length && Math.random() < 0.15 ? fill(pick(TAUNT), { n: pick(f2p).n }) : pick(b.whale ? WHALE_TALK : AMBIENT));
    }
    if ((this.next.pay -= dt) <= 0) {
      this.next.pay = R(25, 50);
      const b = this.randomBot(x => !x.whale);
      if (b) { const amt = pick([499, 2490, 9990, 49990]); b.sp += amt; b.lv = lvOf(b.sp); this.dirty = true;
        if (Math.random() < 0.5) this.chat('buy', '', `${b.n} recarregou ${brl(amt)}. Obrigado pela preferência!`); }
    }
    if ((this.next.boss -= dt) <= 0) {
      this.next.boss = 240;
      if (![...this.mons.values()].some(m => MON[m.type].boss)) {
        this.spawnMon('rei'); this.sys('[EVENTO] O Rei Galinha apareceu! Recompensa: absolutamente nada.'); this.bcast({ t: 'boss' });
      }
    }
    if ((this.next.rival -= dt) <= 0) {
      this.next.rival = 2;
      const w = this.whaleOnline(), top = this.players().sort((a, b) => b.sp - a.sp)[0];
      if (w && top && top.sp > w.sp && this.whale.rage < 4 && !this.raging) {
        this.raging = true;
        this.later(4, () => {
          this.raging = false;
          const w2 = this.whaleOnline(); if (!w2 || !this.chars.has(top.id)) return;
          if (this.whale.rage >= 3) { this.whale.rage = 4; return this.say(w2, `ok ${top.n}, você venceu. acabou meu limite... MÃE?`); }
          const target = Math.round(top.sp * 1.15), amt = target - w2.sp;
          w2.sp = this.whale.sp = target; w2.lv = lvOf(target); this.whale.rage++; this.dirty = true;
          this.say(w2, fill(pick(RAGE), { n: top.n, amt: brl(amt) }));
        });
      }
    }

    const c = [], m = [];
    for (const ch of this.chars.values()) if (!(ch.ban > now)) c.push([ch.id, Math.round(ch.x), Math.round(ch.y), ch.f, ch.a, ch.dead ? 1 : 0]);
    for (const mo of this.mons.values()) m.push([mo.id, mo.type, Math.round(mo.x), Math.round(mo.y), Math.max(0, Math.ceil(mo.hp)), mo.max, mo.a, mo.f || 1]);
    this.bcast({ t: 's', c, m });
    if (this.dirty && now - this.rosterAt >= 500) { this.dirty = false; this.rosterAt = now; this.bcast(this.roster()); }
  }
}

const API = { World, MON, PARTS, COLOURS, SKINS, DEFAULT_LOOK, validLook, randomLook, BOUNDS, SPAWN_AT, TILE, MW, MH, makeMap, brl, lvOf };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.P2W = API;
})(typeof self !== 'undefined' ? self : this);
