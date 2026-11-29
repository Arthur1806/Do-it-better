// =============================================================
// guia3d.js — tela "COMO FAZER": o boneco 3D fazendo o exercício.
//
// • Abre por cima de tudo (inclusive do "Treinando agora").
// • Arrastar gira, pinça dá zoom, toque duplo volta à câmera inicial.
// • Play/pausa, câmera lenta (0,5×), vistas (3D, frente, lado,
//   costas, 360°) e liga/desliga o destaque dos músculos.
// • Mostra a fase da repetição ao vivo (Desce · 2 s / Sobe · 1 s),
//   o contador de repetições, os músculos, o passo a passo e os erros
//   comuns. Numa ficha, dá para passar de um exercício para o outro.
// • Se o nome do exercício não for reconhecido, mostra um movimento
//   parecido do grupo e deixa escolher o certo (fica salvo na ficha).
// • Biblioteca: todos os movimentos, com miniaturas em 3D.
// =============================================================

import { MOVIMENTOS, identificarMovimento, listaMovimentos, NOMES_MUSCULOS, ORDEM_GRUPOS } from './movimentos.js';
import { suporta3D, obterPalco, palcoPronto } from './sim3d.js';
import { esc, formatarNumero } from './utils.js';
import { vibrar, abrirSheet, toast, ICONE_SETA_BAIXO, ICONE_SETA_ESQ, ICONE_SETA_DIR, ICONE_CHECK } from './ui.js';

export const ICONE_3D = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M12 12l8-4.6M12 12v9.2M12 12L4 7.4"/></svg>';
const ICONE_PLAY = '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.7L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>';
const ICONE_PAUSA = '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>';
const ICONE_MUSC = '<span class="g3d-emoji" aria-hidden="true">💪</span>';
const ICONE_TROCAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13l-3-3M20 17H7l3 3"/></svg>';

const VISTAS = [
  ['tres', '3D'],
  ['frente', 'Frente'],
  ['lado', 'Lado'],
  ['costas', 'Costas'],
  ['360', '360°'],
];
const VELOCIDADES = [1, 0.5, 0.25, 1.5];

let raiz = null;
let palco = null;
let est = null;

// -------------------------------------------------------------
// Itens: exercícios da ficha ou movimentos da biblioteca
// -------------------------------------------------------------

/** Converte exercícios de uma ficha em itens do guia. */
export function itensDeExercicios(exercicios = []) {
  return exercicios.map((e) => ({
    nome: e.nome, grupo: e.grupo, anim: e.anim, series: Array.isArray(e.series) ? e.series.length : e.series,
    reps: Array.isArray(e.series) ? (e.series[0] || {}).reps : e.reps,
    carga: Array.isArray(e.series) ? (e.series[0] || {}).carga : e.carga,
    descanso: e.descanso, exId: e.exId || e.id,
  }));
}

function resolver(item) {
  if (item.id && MOVIMENTOS[item.id]) {
    const def = MOVIMENTOS[item.id];
    return { ...item, nome: item.nome || def.nome, grupo: item.grupo || def.grupo, def, exato: true };
  }
  const r = identificarMovimento(item);
  return { ...item, id: r ? r.id : null, def: r ? MOVIMENTOS[r.id] : null, exato: !!(r && r.exato) };
}

/** Movimento (id) que um exercício mostra — para miniaturas nas listas. */
export function movimentoDe(ex) {
  const r = identificarMovimento(ex);
  return r ? r.id : null;
}

// -------------------------------------------------------------
// Abrir / fechar
// -------------------------------------------------------------

/**
 * @param {{ itens: object[], indice?: number, titulo?: string, aoTrocar?: (item, id) => void }} o
 *  aoTrocar: chamado quando a pessoa escolhe outro movimento para um exercício
 */
export async function abrirGuia({ itens, indice = 0, titulo = 'Como fazer', aoTrocar = null }) {
  if (!itens || !itens.length) return;
  if (raiz) fecharGuia(true);
  est = {
    itens: itens.map(resolver),
    i: Math.min(Math.max(0, indice), itens.length - 1),
    titulo,
    aoTrocar,
    vel: 1,
    vista: 'tres',
    destacar: true,
    tocando: true,
    fase: '',
    rep: -1,
  };
  raiz = document.createElement('div');
  raiz.className = 'g3d';
  raiz.setAttribute('role', 'dialog');
  raiz.setAttribute('aria-modal', 'true');
  raiz.setAttribute('aria-label', 'Como fazer o exercício');
  raiz.innerHTML = moldeHTML();
  document.body.appendChild(raiz);
  document.body.classList.add('g3d-aberto');
  ligar(raiz);
  mostrarItem();
  requestAnimationFrame(() => requestAnimationFrame(() => raiz && raiz.classList.add('aberto')));
  vibrar(8);

  if (!suporta3D()) return semWebGL();
  try {
    palco = await obterPalco();
  } catch (e) {
    console.warn('3D indisponível', e);
    return semWebGL();
  }
  if (!raiz) return; // fechou enquanto carregava
  const cena = raiz.querySelector('.g3d-cena');
  palco.anexar(cena);
  palco.tocando = est.tocando;
  palco.velocidade = est.vel;
  palco.destacar = est.destacar;
  palco.ao = hud;
  palco._interagiu = esconderDica;
  usarAtual();
  raiz.classList.add('pronto');
  mostrarDica();
}

export function fecharGuia(imediato = false) {
  if (!raiz) return;
  const r = raiz;
  raiz = null;
  if (palco) {
    palco.ao = null;
    palco.cancelarLote();
    palco.desanexar();
  }
  document.body.classList.remove('g3d-aberto');
  document.removeEventListener('keydown', teclas);
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  if (imediato) r.remove();
  else {
    r.classList.remove('aberto');
    setTimeout(() => r.remove(), 340);
  }
  // as miniaturas esperam o 3D fechar
  setTimeout(processarFila, 400);
}

function teclas(e) {
  if (e.key === 'Escape') fecharGuia();
  if (e.key === ' ' && raiz && !e.target.closest('input,textarea')) {
    e.preventDefault();
    alternarPlay();
  }
}

function semWebGL() {
  if (!raiz) return;
  raiz.classList.add('sem3d');
  const c = raiz.querySelector('.g3d-carregando');
  if (c) c.innerHTML = '<span class="g3d-sem-icone">🧊</span><b>Não deu para abrir o 3D neste aparelho</b><small>O passo a passo continua aqui embaixo.</small>';
}

// -------------------------------------------------------------
// Molde e eventos
// -------------------------------------------------------------
function moldeHTML() {
  return `
    <header class="g3d-topo">
      <button class="g3d-redondo" data-g="fechar" aria-label="Fechar">${ICONE_SETA_BAIXO}</button>
      <div class="g3d-titulo"><small id="g3d-sub"></small><strong id="g3d-nome"></strong></div>
      <button class="g3d-redondo" data-g="trocar" aria-label="Escolher outro movimento">${ICONE_TROCAR}</button>
    </header>
    <div class="g3d-palco">
      <div class="g3d-cena"></div>
      <div class="g3d-carregando"><span class="g3d-spinner"></span><small>Preparando o 3D…</small></div>
      <div class="g3d-hud">
        <div class="g3d-fase" id="g3d-fase"><i></i><b>—</b><small></small></div>
        <div class="g3d-reps"><small>rep</small><b id="g3d-reps">0</b></div>
      </div>
      <div class="g3d-dica" id="g3d-dica"><span>👆</span> Arraste para girar · pinça para zoom</div>
      <div class="g3d-vistas" role="group" aria-label="Câmera">
        ${VISTAS.map(([v, r]) => `<button data-vista="${v}" class="${v === 'tres' ? 'on' : ''}">${r}</button>`).join('')}
      </div>
      <div class="g3d-barra"><i id="g3d-prog"></i></div>
    </div>
    <div class="g3d-controles">
      <button class="g3d-ctl" data-g="ant" aria-label="Exercício anterior">${ICONE_SETA_ESQ}</button>
      <button class="g3d-ctl" data-g="vel" aria-label="Velocidade"><b id="g3d-vel">1×</b></button>
      <button class="g3d-play" data-g="play" aria-label="Pausar">${ICONE_PAUSA}</button>
      <button class="g3d-ctl on" data-g="musc" aria-label="Destacar músculos">${ICONE_MUSC}</button>
      <button class="g3d-ctl" data-g="prox" aria-label="Próximo exercício">${ICONE_SETA_DIR}</button>
    </div>
    <div class="g3d-info" id="g3d-info"></div>
    <div class="g3d-escolha" id="g3d-escolha" hidden></div>`;
}

function ligar(r) {
  document.addEventListener('keydown', teclas);
  r.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vista]');
    if (v) {
      est.vista = v.dataset.vista;
      r.querySelectorAll('[data-vista]').forEach((b) => b.classList.toggle('on', b === v));
      palco && palco.vista(est.vista);
      vibrar(5);
      return;
    }
    const ex = e.target.closest('[data-ir]');
    if (ex) {
      irPara(Number(ex.dataset.ir));
      return;
    }
    const mv = e.target.closest('[data-mov]');
    if (mv) {
      escolherMovimento(mv.dataset.mov);
      return;
    }
    const b = e.target.closest('[data-g]');
    if (!b) return;
    switch (b.dataset.g) {
      case 'fechar':
        fecharGuia();
        break;
      case 'play':
        alternarPlay();
        break;
      case 'vel': {
        const i = VELOCIDADES.indexOf(est.vel);
        est.vel = VELOCIDADES[(i + 1) % VELOCIDADES.length];
        if (palco) palco.velocidade = est.vel;
        r.querySelector('#g3d-vel').textContent = `${String(est.vel).replace('.', ',')}×`;
        b.classList.toggle('on', est.vel !== 1);
        est.fase = ''; // redesenha a duração da fase
        vibrar(5);
        break;
      }
      case 'musc':
        est.destacar = !est.destacar;
        if (palco) palco.destacar = est.destacar;
        b.classList.toggle('on', est.destacar);
        vibrar(5);
        break;
      case 'ant':
        irPara(est.i - 1);
        break;
      case 'prox':
        irPara(est.i + 1);
        break;
      case 'trocar':
        abrirEscolha();
        break;
      case 'fechar-escolha':
        fecharEscolha();
        break;
    }
  });
}

function alternarPlay() {
  est.tocando = !est.tocando;
  if (palco) palco.tocando = est.tocando;
  const b = raiz && raiz.querySelector('[data-g="play"]');
  if (b) {
    b.innerHTML = est.tocando ? ICONE_PAUSA : ICONE_PLAY;
    b.setAttribute('aria-label', est.tocando ? 'Pausar' : 'Continuar');
    b.classList.toggle('parado', !est.tocando);
  }
  vibrar(8);
}

function irPara(i) {
  if (!est || i < 0 || i >= est.itens.length || i === est.i) return;
  const dir = i > est.i ? 1 : -1;
  est.i = i;
  vibrar(6);
  const info = raiz.querySelector('#g3d-info');
  info.classList.remove('entra-dir', 'entra-esq');
  void info.offsetWidth;
  info.classList.add(dir > 0 ? 'entra-dir' : 'entra-esq');
  mostrarItem();
  usarAtual();
}

function usarAtual() {
  if (!palco || !raiz) return;
  const it = est.itens[est.i];
  est.fase = '';
  est.rep = -1;
  if (!it.def) {
    raiz.classList.add('sem-mov');
    return;
  }
  raiz.classList.remove('sem-mov');
  palco.usar(it.def);
  if (est.vista !== 'tres') palco.vista(est.vista);
}

// -------------------------------------------------------------
// Conteúdo
// -------------------------------------------------------------
function ritmo(def) {
  const seq = def.seq || [];
  const partes = seq.filter((s) => s[0] !== s[1] && s[3]).map((s) => `${formatarNumero(s[2], 1)} s ${s[3].toLowerCase()}`);
  return [...new Set(partes)].slice(0, 3).join(' · ');
}

function mostrarItem() {
  const it = est.itens[est.i];
  const n = est.itens.length;
  raiz.querySelector('#g3d-nome').textContent = it.nome;
  raiz.querySelector('#g3d-sub').textContent = n > 1 ? `${est.titulo} · ${est.i + 1} de ${n}` : est.titulo;
  raiz.querySelector('[data-g="ant"]').disabled = est.i === 0;
  raiz.querySelector('[data-g="prox"]').disabled = est.i === n - 1;
  raiz.classList.toggle('um-so', n === 1);
  const def = it.def;
  const musc = def ? Object.entries(def.musc || {}).sort((a, b) => b[1] - a[1]) : [];
  const ficha = it.series
    ? `<div class="g3d-ficha">
        <div><b>${it.series}</b><small>séries</small></div>
        <div><b>${it.reps}</b><small>${/prancha/i.test(it.nome) ? 'segundos' : 'reps'}</small></div>
        ${it.carga ? `<div><b>${formatarNumero(it.carga, 2)}</b><small>kg</small></div>` : ''}
        ${it.descanso ? `<div><b>${it.descanso}s</b><small>descanso</small></div>` : ''}
      </div>`
    : '';
  const chips = n > 1
    ? `<div class="g3d-exs" role="tablist">${est.itens.map((x, i) => `<button class="g3d-ex ${i === est.i ? 'on' : ''}" data-ir="${i}" role="tab" aria-selected="${i === est.i}"><span>${i + 1}</span>${esc(x.nome)}</button>`).join('')}</div>`
    : '';
  const aviso = !def
    ? `<div class="g3d-aviso">Ainda não temos a simulação de <b>${esc(it.nome)}</b>. Escolha o movimento mais parecido:<button class="btn primario largo" data-g="trocar">${ICONE_TROCAR} Escolher movimento</button></div>`
    : !it.exato
      ? `<div class="g3d-aviso leve">Não reconhecemos o nome <b>"${esc(it.nome)}"</b>, então mostramos um movimento típico de ${esc(it.grupo || 'treino')}: <b>${esc(def.nome)}</b>.${est.aoTrocar ? ' <button class="btn-texto" data-g="trocar">Escolher o certo</button>' : ''}</div>`
      : it.def.nome !== it.nome
        ? `<p class="g3d-mostrando">Simulação: <b>${esc(def.nome)}</b></p>`
        : '';

  raiz.querySelector('#g3d-info').innerHTML = `
    ${chips}
    ${aviso}
    ${ficha}
    ${def ? `
    <section class="g3d-bloco">
      <h3>Músculos trabalhados</h3>
      <div class="g3d-musc">${musc.map(([m, w]) => `<span class="${w >= 0.75 ? 'p' : 's'}"><i></i>${NOMES_MUSCULOS[m] || m}</span>`).join('')}</div>
      <small class="g3d-legenda"><i class="p"></i> principal <i class="s"></i> auxiliar</small>
    </section>
    <section class="g3d-bloco">
      <h3>Passo a passo</h3>
      <ol class="g3d-passos">${(def.passos || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
    </section>
    ${(def.evite || []).length ? `<section class="g3d-bloco evite">
      <h3>Evite</h3>
      <ul>${def.evite.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    </section>` : ''}
    <section class="g3d-bloco g3d-linhas">
      ${def.resp ? `<p><span>🫁</span><span><b>Respiração</b>${esc(def.resp)}</span></p>` : ''}
      ${ritmo(def) ? `<p><span>⏱️</span><span><b>Ritmo da simulação</b>${esc(ritmo(def))}</span></p>` : ''}
      ${def.equip ? `<p><span>🏋️</span><span><b>Equipamento</b>${esc(def.equip)}</span></p>` : ''}
    </section>` : ''}
    ${n > 1 && est.i < n - 1 ? `<button class="btn secundario largo g3d-seguinte" data-g="prox">Próximo: ${esc(est.itens[est.i + 1].nome)} ${ICONE_SETA_DIR}</button>` : ''}
    <p class="dica centro g3d-rodape">Toque duas vezes no boneco para voltar à câmera inicial.</p>`;
  // centraliza o exercício atual na faixa (sem scrollIntoView, que rola a página inteira)
  const ativo = raiz.querySelector('.g3d-ex.on');
  const faixa = raiz.querySelector('.g3d-exs');
  if (ativo && faixa) faixa.scrollLeft = Math.max(0, ativo.offsetLeft - (faixa.clientWidth - ativo.offsetWidth) / 2);
  raiz.querySelector('#g3d-info').scrollTop = 0;
}

/** Atualiza fase, repetições e barra (a cada quadro, só o necessário). */
function hud(info) {
  if (!raiz) return;
  if (info.fase !== est.fase) {
    est.fase = info.fase;
    const f = raiz.querySelector('#g3d-fase');
    const tipo = info.pausa ? 'pausa' : info.esforco >= 0.9 ? 'forca' : 'controle';
    f.className = `g3d-fase ${tipo} ${info.fase ? '' : 'vazia'}`;
    f.querySelector('b').textContent = info.fase || '·';
    f.querySelector('small').textContent = info.fase ? `${formatarNumero(info.dur / est.vel, 1)} s` : '';
    f.classList.remove('pulsa');
    void f.offsetWidth;
    f.classList.add('pulsa');
  }
  if (info.ciclo !== est.rep) {
    est.rep = info.ciclo;
    const r = raiz.querySelector('#g3d-reps');
    r.textContent = info.ciclo;
    if (info.ciclo > 0) {
      r.classList.remove('salta');
      void r.offsetWidth;
      r.classList.add('salta');
    }
  }
  const p = raiz.querySelector('#g3d-prog');
  p.style.transform = `scaleX(${info.cicloProg.toFixed(4)})`;
}

let dicaTimer = null;
function mostrarDica() {
  let n = 0;
  try {
    n = Number(localStorage.getItem('dib-g3d-dica') || 0);
  } catch (_) {}
  if (n >= 3 || !raiz) return;
  try {
    localStorage.setItem('dib-g3d-dica', String(n + 1));
  } catch (_) {}
  const d = raiz.querySelector('#g3d-dica');
  d.classList.add('visivel');
  dicaTimer = setTimeout(esconderDica, 4200);
}
function esconderDica() {
  clearTimeout(dicaTimer);
  const d = raiz && raiz.querySelector('#g3d-dica');
  if (d) d.classList.remove('visivel');
}

// -------------------------------------------------------------
// Escolher outro movimento (painel dentro do guia)
// -------------------------------------------------------------
function abrirEscolha() {
  const painel = raiz.querySelector('#g3d-escolha');
  const atual = est.itens[est.i].id;
  const lista = listaMovimentos();
  painel.innerHTML = `
    <div class="g3d-escolha-topo">
      <strong>Qual é o movimento?</strong>
      <button class="btn-texto" data-g="fechar-escolha">Fechar</button>
    </div>
    <p class="dica">${est.aoTrocar ? 'A escolha fica salva neste exercício da ficha.' : 'Veja a simulação de outro movimento.'}</p>
    <div class="g3d-escolha-lista">
      ${ORDEM_GRUPOS.map((g) => {
        const doGrupo = lista.filter((m) => m.grupo === g);
        if (!doGrupo.length) return '';
        return `<h4>${g}</h4><div class="g3d-escolha-grade">${doGrupo.map((m) => `<button class="g3d-mov ${m.id === atual ? 'on' : ''}" data-mov="${m.id}">
          <img data-mini="${m.id}" alt="" ${srcMini(m.id)}><span>${esc(m.nome)}</span>${m.id === atual ? `<i>${ICONE_CHECK}</i>` : ''}</button>`).join('')}</div>`;
      }).join('')}
    </div>`;
  painel.hidden = false;
  requestAnimationFrame(() => painel.classList.add('aberto'));
  // o painel cobre o 3D: dá para usar o renderizador para gerar as miniaturas
  const faltam = lista.filter((m) => !MINI.has(m.id)).map((m) => [m.id, MOVIMENTOS[m.id]]);
  if (palco && faltam.length) {
    lote = palco.miniaturasEmLote(faltam, (id, url) => {
      if (!url) return;
      MINI.set(id, url);
      painel.querySelectorAll(`img[data-mini="${id}"]`).forEach((img) => (img.src = url));
    });
  }
}
let lote = null;
async function pararLote() {
  if (!lote || !palco) return;
  palco.cancelarLote();
  await lote;
  lote = null;
}
async function fecharEscolha() {
  const painel = raiz && raiz.querySelector('#g3d-escolha');
  if (!painel) return;
  painel.classList.remove('aberto');
  setTimeout(() => (painel.hidden = true), 260);
  await pararLote();
}
async function escolherMovimento(id) {
  const it = est.itens[est.i];
  const def = MOVIMENTOS[id];
  if (!def) return;
  await pararLote();
  Object.assign(it, { id, def, exato: true, anim: id });
  if (est.aoTrocar && it.exId) {
    est.aoTrocar(it, id);
    toast(`Movimento salvo: ${def.nome}`);
  }
  await fecharEscolha();
  if (!raiz) return;
  mostrarItem();
  usarAtual();
  vibrar(10);
}

// -------------------------------------------------------------
// Miniaturas (imagens do boneco em pose, geradas no aparelho)
// -------------------------------------------------------------
const MINI = new Map();
const fila = [];
let processando = false;

function srcMini(id) {
  return MINI.has(id) ? `src="${MINI.get(id)}"` : '';
}

/** Procura <img data-mini="id"> sem imagem e agenda a geração. */
export function preencherMiniaturas(el) {
  if (!el || !suporta3D()) return;
  el.querySelectorAll('img[data-mini]').forEach((img) => {
    const id = img.dataset.mini;
    if (!id || !MOVIMENTOS[id]) return;
    if (MINI.has(id)) {
      if (img.getAttribute('src') !== MINI.get(id)) img.src = MINI.get(id);
      img.classList.add('ok');
    } else if (!fila.includes(id)) fila.push(id);
  });
  if (fila.length) agendar();
}

const ocioso = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 160));
function agendar() {
  if (processando) return;
  ocioso(processarFila);
}

async function processarFila() {
  if (processando || !fila.length) return;
  if (raiz) return; // o 3D está aberto: espera fechar
  processando = true;
  try {
    const p = await obterPalco();
    while (fila.length && !raiz) {
      const id = fila.shift();
      if (MINI.has(id)) continue;
      const url = p.miniatura(MOVIMENTOS[id], 132, 132);
      if (!url) break;
      MINI.set(id, url);
      document.querySelectorAll(`img[data-mini="${id}"]`).forEach((img) => {
        img.src = url;
        img.classList.add('ok');
      });
      await new Promise((r) => setTimeout(r, 30));
    }
  } catch (e) {
    fila.length = 0;
  }
  processando = false;
  if (fila.length && !raiz) agendar();
}

/** HTML de uma miniatura (com o ícone do grupo enquanto não carrega). */
export function miniHTML(id, classe = '') {
  if (!id) return `<span class="mini3d vazia ${classe}">🏋️</span>`;
  return `<span class="mini3d ${classe}"><img data-mini="${id}" alt="" ${srcMini(id)} ${MINI.has(id) ? 'class="ok"' : ''}></span>`;
}

// -------------------------------------------------------------
// Biblioteca (folha com todos os movimentos)
// -------------------------------------------------------------
export function abrirBiblioteca() {
  const lista = listaMovimentos();
  let filtro = 'Todos';
  const grupos = ['Todos', ...ORDEM_GRUPOS.filter((g) => lista.some((m) => m.grupo === g))];
  const visiveis = () => (filtro === 'Todos' ? lista : lista.filter((m) => m.grupo === filtro));
  const grade = () => visiveis().map((m, i) => `<button class="bib-card" data-bib="${i}">
      ${miniHTML(m.id, 'grande')}
      <span class="bib-nome">${esc(m.nome)}</span>
      <small>${esc(m.grupo)}</small>
    </button>`).join('');
  abrirSheet({
    titulo: 'Guia de movimentos 3D',
    classe: 'sheet-alta',
    html: `<p class="dica">Toque num exercício para ver o boneco fazendo o movimento certo. Gire, dê zoom e veja em câmera lenta.</p>
      <div class="chips-linha bib-filtros">${grupos.map((g) => `<button class="chip ${g === filtro ? 'on' : ''}" data-bib-g="${g}">${g}</button>`).join('')}</div>
      <div class="bib-grade">${grade()}</div>`,
    aoMontar(corpo) {
      const g = corpo.querySelector('.bib-grade');
      preencherMiniaturas(corpo);
      corpo.addEventListener('click', (e) => {
        const f = e.target.closest('[data-bib-g]');
        if (f) {
          filtro = f.dataset.bibG;
          corpo.querySelectorAll('[data-bib-g]').forEach((b) => b.classList.toggle('on', b === f));
          g.innerHTML = grade();
          preencherMiniaturas(corpo);
          vibrar(5);
          return;
        }
        const c = e.target.closest('[data-bib]');
        if (c) {
          const v = visiveis();
          abrirGuia({ itens: v.map((m) => ({ id: m.id })), indice: Number(c.dataset.bib), titulo: filtro === 'Todos' ? 'Guia de movimentos' : filtro });
        }
      });
    },
  });
}

/** Pré-carrega o 3D quando o aparelho estiver livre (abre mais rápido). */
export function preaquecer() {
  if (palcoPronto() || !suporta3D()) return;
  ocioso(() => obterPalco().catch(() => {}));
}
