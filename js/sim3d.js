// =============================================================
// sim3d.js — MOTOR 3D dos movimentos ("Como fazer" na aba Treinos).
//
// • Usa o Three.js (js/vendor/three.module.min.js), carregado só na
//   primeira vez que alguém abre uma simulação (o app abre rápido).
// • O boneco é um manequim articulado: tronco em hierarquia (pelve →
//   cintura → peito → pescoço → cabeça) e braços/pernas por CINEMÁTICA
//   INVERSA de 2 ossos — cada exercício só diz onde ficam as mãos e os
//   pés, e os cotovelos e joelhos se ajeitam sozinhos (com uma "dica"
//   de direção). Assim a barra fica sempre na mão e o pé no chão.
// • Os músculos trabalhados acendem (laranja = principal, âmbar =
//   secundário) e ficam mais fortes na fase de esforço.
// • Equipamentos (barra, halteres, banco, polia, leg press...) seguem
//   as mãos e os pés a cada quadro.
// • Câmera: arrastar gira, pinça dá zoom, toque duplo volta ao início.
// • As cores do boneco vêm do SEU personagem (pele, roupa, calça, tênis).
// Um único renderizador (WebGL) é criado e reaproveitado em tudo,
// inclusive para gerar as miniaturas dos exercícios.
// =============================================================

import { dados } from './store.js';
import { CORES, CATEGORIAS } from './visual.js';

let T = null; // o módulo three
let carregando = null;
let palco = null;

/** O aparelho tem WebGL? (sem ele, a tela mostra só o passo a passo) */
export function suporta3D() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (_) {
    return false;
  }
}

/** Carrega o Three.js (uma vez) e devolve o palco único. */
export function obterPalco() {
  if (palco) return Promise.resolve(palco);
  if (!carregando) {
    carregando = import('./vendor/three.module.min.js')
      .then((m) => {
        T = m;
        palco = new Palco();
        return palco;
      })
      .catch((e) => {
        carregando = null;
        throw e;
      });
  }
  return carregando;
}

/** Já carregado? (para não esperar à toa) */
export const palcoPronto = () => !!palco;

// -------------------------------------------------------------
// Medidas do corpo (metros). O boneco olha para +Z, Y é para cima
// e +X é o lado ESQUERDO dele.
// -------------------------------------------------------------
const M = {
  quadril: [0.095, -0.04, 0], // articulação do quadril, no espaço da pelve
  cintura: 0.1, // pelve → cintura
  torax: 0.2, // cintura → peito
  ombro: [0.185, 0.2, -0.01], // ombro, no espaço do peito
  pescoco: [0, 0.235, -0.01],
  braco: 0.29,
  antebraco: 0.26,
  mao: 0.07, // do punho até o centro da pegada
  coxa: 0.45,
  canela: 0.43,
};
const L_BRACO2 = M.antebraco + M.mao; // cotovelo → pegada (punho reto)

const PRINCIPAL = 0xff4b2b; // músculo principal
const SECUNDARIO = 0xffad2e; // músculo secundário
const GRAUS = Math.PI / 180;

// ---------- cores do personagem do jogador ----------
function corDo(cat, id, padrao) {
  const c = CATEGORIAS.find((x) => x.id === cat);
  const lista = CORES[c ? c.paleta : cat] || [];
  const item = lista.find((x) => x.id === id);
  return item ? item.hex : padrao;
}
function coresDoJogador() {
  let a = {};
  try {
    a = dados().avatar || {};
  } catch (_) {}
  const roupa = corDo('corRoupa', a.corRoupa, '#3b82f6');
  return {
    pele: corDo('pele', a.pele, '#f1c27d'),
    cabelo: corDo('corCabelo', a.corCabelo, '#5b3a29'),
    roupa,
    calca: corDo('corCalca', a.corCalca, '#273041'),
    sapato: corDo('corSapato', a.corSapato, '#f1f5f9'),
    careca: a.cabelo === 'careca' || a.cabelo === 'raspado',
  };
}

// -------------------------------------------------------------
// Geometrias reaproveitadas
// -------------------------------------------------------------
let GEO = null;
function geos() {
  if (GEO) return GEO;
  GEO = {
    esfera: new T.SphereGeometry(1, 22, 16),
    esferaBaixa: new T.SphereGeometry(1, 14, 10),
    cilindro: new T.CylinderGeometry(1, 1, 1, 18, 1),
    cilindroBaixo: new T.CylinderGeometry(1, 1, 1, 10, 1),
    hex: new T.CylinderGeometry(1, 1, 1, 6, 1),
    caixa: new T.BoxGeometry(1, 1, 1),
    capCabelo: new T.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    membros: new Map(),
  };
  return GEO;
}
/** Segmento de membro: "cápsula" afinando de r1 (em y=0) até r2 (em y=len). */
function geoMembro(len, r1, r2) {
  const k = `${len}|${r1}|${r2}`;
  const g = geos().membros;
  if (g.has(k)) return g.get(k);
  const pts = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
    pts.push(new T.Vector2(Math.max(1e-4, Math.cos(a) * r1), Math.sin(a) * r1));
  }
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    pts.push(new T.Vector2(r1 + (r2 - r1) * t + Math.sin(t * Math.PI) * Math.min(r1, r2) * 0.12, t * len));
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push(new T.Vector2(Math.max(1e-4, Math.cos(a) * r2), len + Math.sin(a) * r2));
  }
  const geo = new T.LatheGeometry(pts, 20);
  g.set(k, geo);
  return geo;
}

function mat(cor, { rug = 0.65, met = 0, ...resto } = {}) {
  return new T.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, ...resto });
}

/** Malha de elipsoide (esfera escalada). */
function elipse(material, [x, y, z], [sx, sy, sz], rot = null, geo = null) {
  const m = new T.Mesh(geo || geos().esfera, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// -------------------------------------------------------------
// O BONECO
// -------------------------------------------------------------
function construirBoneco(cores) {
  const mats = {
    pele: mat(cores.pele, { rug: 0.58 }),
    roupa: mat(cores.roupa, { rug: 0.82 }),
    calca: mat(cores.calca, { rug: 0.86 }),
    sapato: mat(cores.sapato, { rug: 0.55 }),
    sola: mat(0xf8fafc, { rug: 0.7 }),
    cabelo: mat(cores.cabelo, { rug: 0.92 }),
    olho: mat(0x141826, { rug: 0.3 }),
  };
  const musculos = {}; // grupo → [{ malha, base: Color }]
  /** Músculo: elipsoide com material próprio para poder acender. */
  const musc = (grupo, base, pos, esc, rot) => {
    const m = mats[base].clone();
    const malha = elipse(m, pos, esc, rot);
    (musculos[grupo] ||= []).push({ malha, base: m.color.clone() });
    return malha;
  };

  const raiz = new T.Group();
  const pelve = new T.Group();
  const cintura = new T.Group();
  const peito = new T.Group();
  const pescoco = new T.Group();
  const cabeca = new T.Group();
  raiz.add(pelve);
  pelve.add(cintura);
  cintura.position.set(0, M.cintura, 0);
  cintura.add(peito);
  peito.position.set(0, M.torax, 0);
  peito.add(pescoco);
  pescoco.position.set(...M.pescoco);
  pescoco.add(cabeca);
  cabeca.position.set(0, 0.075, 0);

  // pelve (short)
  pelve.add(elipse(mats.calca, [0, -0.025, 0], [0.165, 0.115, 0.118]));
  pelve.add(musc('gluteos', 'calca', [0.07, -0.06, -0.06], [0.085, 0.095, 0.072]));
  pelve.add(musc('gluteos', 'calca', [-0.07, -0.06, -0.06], [0.085, 0.095, 0.072]));
  pelve.add(elipse(mats.calca, [0, 0.055, 0.0], [0.15, 0.06, 0.11])); // cós
  // cintura / abdômen (camiseta)
  cintura.add(elipse(mats.roupa, [0, 0.06, 0], [0.145, 0.14, 0.105]));
  cintura.add(musc('abdomen', 'roupa', [0, 0.07, 0.062], [0.088, 0.125, 0.052]));
  cintura.add(musc('lombar', 'roupa', [0, 0.05, -0.062], [0.088, 0.1, 0.05]));
  // peito
  peito.add(elipse(mats.roupa, [0, 0.1, -0.012], [0.172, 0.168, 0.115]));
  peito.add(musc('peito', 'roupa', [0.074, 0.13, 0.066], [0.082, 0.068, 0.052], [0, 0, 0.18]));
  peito.add(musc('peito', 'roupa', [-0.074, 0.13, 0.066], [0.082, 0.068, 0.052], [0, 0, -0.18]));
  peito.add(musc('costas', 'roupa', [0.1, 0.07, -0.058], [0.068, 0.14, 0.062], [0, 0, -0.22]));
  peito.add(musc('costas', 'roupa', [-0.1, 0.07, -0.058], [0.068, 0.14, 0.062], [0, 0, 0.22]));
  peito.add(musc('costas', 'roupa', [0, 0.15, -0.078], [0.11, 0.08, 0.045]));
  peito.add(musc('trapezio', 'roupa', [0, 0.212, -0.035], [0.125, 0.052, 0.068]));
  // pescoço e cabeça
  const pesc = new T.Mesh(geos().cilindro, mats.pele);
  pesc.scale.set(0.046, 0.1, 0.046);
  pesc.position.set(0, 0.04, 0.004);
  pesc.castShadow = true;
  pescoco.add(pesc);
  cabeca.add(elipse(mats.pele, [0, 0.085, 0.012], [0.094, 0.114, 0.104]));
  if (!cores.careca) {
    const cap = elipse(mats.cabelo, [0, 0.1, 0.0], [0.101, 0.11, 0.112], [-0.38, 0, 0], geos().capCabelo);
    cabeca.add(cap);
  }
  cabeca.add(elipse(mats.olho, [0.034, 0.095, 0.098], [0.012, 0.014, 0.008]));
  cabeca.add(elipse(mats.olho, [-0.034, 0.095, 0.098], [0.012, 0.014, 0.008]));
  cabeca.add(elipse(mats.pele, [0, 0.07, 0.112], [0.014, 0.02, 0.016]));
  cabeca.add(elipse(mats.pele, [0.094, 0.085, 0.005], [0.014, 0.028, 0.02]));
  cabeca.add(elipse(mats.pele, [-0.094, 0.085, 0.005], [0.014, 0.028, 0.02]));

  // âncoras dos ombros e quadris
  const ombro = { E: new T.Object3D(), D: new T.Object3D() };
  ombro.E.position.set(M.ombro[0], M.ombro[1], M.ombro[2]);
  ombro.D.position.set(-M.ombro[0], M.ombro[1], M.ombro[2]);
  peito.add(ombro.E, ombro.D);
  const quadril = { E: new T.Object3D(), D: new T.Object3D() };
  quadril.E.position.set(...M.quadril);
  quadril.D.position.set(-M.quadril[0], M.quadril[1], M.quadril[2]);
  pelve.add(quadril.E, quadril.D);

  // membros (posicionados no mundo a cada quadro)
  const seg = () => {
    const g = new T.Group();
    raiz.add(g);
    return g;
  };
  const membro = (g, len, r1, r2, material) => {
    const m = new T.Mesh(geoMembro(len, r1, r2), material);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };
  const lados = {};
  for (const s of ['E', 'D']) {
    const braco = seg();
    membro(braco, M.braco, 0.05, 0.04, mats.pele);
    braco.add(musc('ombros', 'pele', [0, 0.035, 0], [0.066, 0.086, 0.066]));
    braco.add(musc('biceps', 'pele', [0, 0.15, 0.022], [0.039, 0.086, 0.037]));
    braco.add(musc('triceps', 'pele', [0, 0.125, -0.022], [0.042, 0.1, 0.039]));
    const antebraco = seg();
    membro(antebraco, M.antebraco, 0.04, 0.029, mats.pele);
    antebraco.add(musc('antebraco', 'pele', [0, 0.075, 0.004], [0.042, 0.086, 0.038]));
    const mao = seg();
    mao.add(elipse(mats.pele, [0, 0.042, 0.004], [0.04, 0.052, 0.031]));
    mao.add(elipse(mats.pele, [0, 0.03, 0.03], [0.012, 0.03, 0.014], [0.5, 0, 0])); // polegar
    const coxa = seg();
    membro(coxa, M.coxa, 0.085, 0.055, mats.pele);
    const perna = new T.Mesh(geoMembro(0.2, 0.094, 0.085), mats.calca);
    perna.castShadow = true;
    coxa.add(perna);
    coxa.add(musc('quadriceps', 'pele', [0, 0.27, 0.033], [0.062, 0.15, 0.05]));
    coxa.add(musc('posterior', 'pele', [0, 0.26, -0.033], [0.058, 0.14, 0.048]));
    const canela = seg();
    membro(canela, M.canela, 0.055, 0.036, mats.pele);
    canela.add(musc('panturrilha', 'pele', [0, 0.13, -0.03], [0.05, 0.11, 0.046]));
    const meia = new T.Mesh(geos().cilindro, mats.sola);
    meia.scale.set(0.04, 0.06, 0.04);
    meia.position.set(0, M.canela - 0.02, 0);
    canela.add(meia);
    const pe = seg();
    pe.add(elipse(mats.sapato, [0, 0.055, -0.03], [0.047, 0.125, 0.044]));
    pe.add(elipse(mats.sola, [0, 0.06, -0.066], [0.05, 0.13, 0.014]));
    lados[s] = { braco, antebraco, mao, coxa, canela, pe };
  }

  return { raiz, pelve, cintura, peito, pescoco, cabeca, ombro, quadril, lados, musculos, mats };
}

// -------------------------------------------------------------
// Matemática: IK de dois ossos e orientação dos segmentos
// -------------------------------------------------------------
const V = () => new T.Vector3();
let TMP = null;
function tmp() {
  if (TMP) return TMP;
  TMP = { a: V(), b: V(), c: V(), d: V(), x: V(), y: V(), z: V(), m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(0, 0, 0, 'YXZ') };
  return TMP;
}

/**
 * Dois ossos: da raiz A até o alvo, com o "meio" (cotovelo/joelho)
 * empurrado para o lado do polo. Grava a junta em J, o fim em F e a
 * direção perpendicular usada em P.
 */
function ik2(A, alvo, l1, l2, polo, J, F, P) {
  const t = tmp();
  const dir = t.a.subVectors(alvo, A);
  let d = dir.length();
  if (d < 1e-6) {
    dir.set(0, -1, 0);
    d = 1e-3;
  } else dir.divideScalar(d);
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.9995);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  P.copy(polo).addScaledVector(dir, -polo.dot(dir));
  if (P.lengthSq() < 1e-8) {
    P.set(0, 0, 1).addScaledVector(dir, -dir.z);
    if (P.lengthSq() < 1e-8) P.set(1, 0, 0);
  }
  P.normalize();
  J.copy(A).addScaledVector(dir, a).addScaledVector(P, h);
  F.copy(A).addScaledVector(dir, d);
}

/** Coloca um grupo com Y = A→B e Z = "frente" (perpendicular). */
function orientar(g, A, B, frente) {
  const t = tmp();
  t.y.subVectors(B, A);
  if (t.y.lengthSq() < 1e-10) t.y.set(0, 1, 0);
  t.y.normalize();
  basear(g, A, t.y, frente);
}
function basear(g, origem, eixoY, frente) {
  const t = tmp();
  t.y.copy(eixoY).normalize();
  t.z.copy(frente).addScaledVector(t.y, -frente.dot(t.y));
  if (t.z.lengthSq() < 1e-8) {
    t.z.set(0, 0, 1).addScaledVector(t.y, -t.y.z);
    if (t.z.lengthSq() < 1e-8) t.z.set(1, 0, 0).addScaledVector(t.y, -t.y.x);
  }
  t.z.normalize();
  t.x.crossVectors(t.y, t.z);
  t.m.makeBasis(t.x, t.y, t.z);
  g.quaternion.setFromRotationMatrix(t.m);
  g.position.copy(origem);
}

// -------------------------------------------------------------
// Movimento: prepara os quadros-chave e avalia a pose no tempo
// -------------------------------------------------------------
const PARES = [
  ['m', 'mE', 'mD'],
  ['c', 'cE', 'cD'],
  ['p', 'pE', 'pD'],
  ['j', 'jE', 'jD'],
  ['dp', 'dpE', 'dpD'],
];
const espelhar = (v) => (v ? [-v[0], v[1], v[2]] : v);

function lados(obj) {
  const o = { ...obj };
  for (const [s, e, d] of PARES) {
    if (obj[s] !== undefined) {
      if (obj[e] === undefined) o[e] = obj[s];
      if (obj[d] === undefined) o[d] = espelhar(obj[s]);
      delete o[s];
    }
  }
  return o;
}

const PADRAO = {
  pel: [0, 0.985, 0],
  pr: [0, 0, 0],
  esp: [0, 0, 0],
  cab: [0, 0, 0],
  omb: [0, 0],
  mRef: 'w',
  pRef: 'w',
  m: [0.22, 0.9, 0.03],
  c: [0.3, -0.2, -1],
  p: [0.12, 0.08, 0],
  j: [0.15, 0, 1],
  dp: [0.12, 0, 1],
};

/** Junta o padrão, a base do exercício e cada quadro-chave. */
export function prepararMovimento(def) {
  if (def._pronto) return def._pronto;
  const base = { ...lados(PADRAO), ...lados(def.base || {}) };
  const kf = (def.kf || [{}]).map((k) => ({ ...base, ...lados(k) }));
  let seq = def.seq;
  if (!seq) seq = [[0, 0, 2, 'Segure', 0.8]];
  const dur = seq.reduce((t, s) => t + s[2], 0);
  def._pronto = { def, kf, seq, dur };
  return def._pronto;
}

const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t, out = []) => {
  for (let i = 0; i < a.length; i++) out[i] = lerp(a[i], b[i] === undefined ? a[i] : b[i], t);
  return out;
};
const suave = (t) => t * t * (3 - 2 * t); // começa e termina devagar

/** Em que parte da sequência estamos no tempo t (segundos). */
function trecho(p, t) {
  const ciclo = Math.floor(t / p.dur);
  let r = t - ciclo * p.dur;
  for (let i = 0; i < p.seq.length; i++) {
    const s = p.seq[i];
    if (r <= s[2] || i === p.seq.length - 1) return { s, i, prog: Math.min(1, r / s[2]), ciclo };
    r -= s[2];
  }
  return { s: p.seq[0], i: 0, prog: 0, ciclo };
}

// -------------------------------------------------------------
// EQUIPAMENTOS
// -------------------------------------------------------------
function materiaisEquip() {
  return {
    metal: mat(0xc9d1dc, { rug: 0.28, met: 0.85 }),
    escuro: mat(0x2a2f3d, { rug: 0.45, met: 0.6 }),
    anilha: mat(0x1b1f2b, { rug: 0.55, met: 0.2 }),
    anilhaCor: mat(0x7c3aed, { rug: 0.5, met: 0.1 }),
    estofado: mat(0x262b3b, { rug: 0.75 }),
    estrutura: mat(0x3a4152, { rug: 0.4, met: 0.55 }),
    cabo: mat(0x11141c, { rug: 0.5 }),
    tapete: mat(0x5b3fd0, { rug: 0.9 }),
    madeira: mat(0x8a5a3b, { rug: 0.8 }),
    mochila: mat(0xe11d48, { rug: 0.85 }),
  };
}

function malha(geo, material, { pos, esc, rot, sombra = true } = {}) {
  const m = new T.Mesh(geo, material);
  if (pos) m.position.set(...pos);
  if (esc) m.scale.set(...esc);
  if (rot) m.rotation.set(...rot);
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
}
/** Cilindro entre dois pontos (raio r). */
function hasteEntre(m, A, B, r) {
  const t = tmp();
  t.d.subVectors(B, A);
  const len = Math.max(1e-4, t.d.length());
  m.position.copy(A).addScaledVector(t.d, 0.5);
  m.scale.set(r, len, r);
  m.quaternion.setFromUnitVectors(t.c.set(0, 1, 0), t.d.divideScalar(len));
}

/** Cada equipamento: { obj, atualizar(S) } */
const EQUIP = {
  barra(o, me) {
    const g = new T.Group();
    const comp = o.comp || 1.8;
    const r = o.anilha || 0.2;
    g.add(malha(geos().cilindro, me.metal, { esc: [0.014, comp, 0.014], rot: [0, 0, Math.PI / 2] }));
    for (const s of [1, -1]) {
      g.add(malha(geos().cilindro, me.metal, { pos: [s * (comp / 2 - 0.17), 0, 0], esc: [0.026, 0.32, 0.026], rot: [0, 0, Math.PI / 2] }));
      if (r > 0) {
        g.add(malha(geos().cilindro, me.anilhaCor, { pos: [s * (comp / 2 - 0.29), 0, 0], esc: [r, 0.045, r], rot: [0, 0, Math.PI / 2] }));
        g.add(malha(geos().cilindro, me.anilha, { pos: [s * (comp / 2 - 0.24), 0, 0], esc: [r * 0.78, 0.04, r * 0.78], rot: [0, 0, Math.PI / 2] }));
        g.add(malha(geos().cilindro, me.metal, { pos: [s * (comp / 2 - 0.205), 0, 0], esc: [0.034, 0.025, 0.034], rot: [0, 0, Math.PI / 2] }));
      }
    }
    const t = tmp();
    return {
      obj: g,
      atualizar(S) {
        g.position.addVectors(S.mao.E, S.mao.D).multiplyScalar(0.5);
        if (o.desce) g.position.y -= o.desce;
        t.b.subVectors(S.mao.E, S.mao.D).normalize();
        g.quaternion.setFromUnitVectors(t.c.set(1, 0, 0), t.b);
      },
    };
  },

  halteres(o, me) {
    const cria = () => {
      const g = new T.Group();
      const r = o.r || 0.052;
      g.add(malha(geos().cilindro, me.metal, { esc: [0.016, 0.13, 0.016], rot: [0, 0, Math.PI / 2] }));
      for (const s of [1, -1]) {
        g.add(malha(geos().hex, me.anilha, { pos: [s * 0.1, 0, 0], esc: [r, 0.075, r], rot: [0, 0, Math.PI / 2] }));
        g.add(malha(geos().cilindro, me.anilhaCor, { pos: [s * 0.14, 0, 0], esc: [r * 0.5, 0.008, r * 0.5], rot: [0, 0, Math.PI / 2] }));
      }
      return g;
    };
    const g = new T.Group();
    const h = { E: cria(), D: cria() };
    g.add(h.E, h.D);
    const t = tmp();
    const eixo = new T.Vector3();
    return {
      obj: g,
      atualizar(S) {
        for (const s of ['E', 'D']) {
          const f = S.antebracoDir[s];
          const modo = o.eixo || 'x';
          if (modo === 'sag') eixo.crossVectors(f, t.c.set(1, 0, 0));
          else if (modo === 'mao') eixo.copy(S.maoX[s]);
          else eixo.set(modo === 'x' ? 1 : 0, modo === 'y' ? 1 : 0, modo === 'z' ? 1 : 0).addScaledVector(f, -(modo === 'x' ? f.x : modo === 'y' ? f.y : f.z));
          if (eixo.lengthSq() < 1e-6) eixo.set(0, 0, 1);
          eixo.normalize();
          h[s].position.copy(S.mao[s]);
          h[s].quaternion.setFromUnitVectors(t.c.set(1, 0, 0), eixo);
        }
      },
    };
  },

  /** Um halter só, seguro pelas duas mãos (tríceps francês). */
  halterUnico(o, me) {
    const g = new T.Group();
    const r = o.r || 0.07;
    g.add(malha(geos().cilindro, me.metal, { esc: [0.018, 0.26, 0.018] }));
    for (const s of [1, -1]) g.add(malha(geos().hex, me.anilha, { pos: [0, s * 0.15, 0], esc: [r, 0.06, r] }));
    const t = tmp();
    return {
      obj: g,
      atualizar(S) {
        t.b.addVectors(S.antebracoDir.E, S.antebracoDir.D).normalize();
        g.position.addVectors(S.mao.E, S.mao.D).multiplyScalar(0.5).addScaledVector(t.b, 0.07);
        g.quaternion.setFromUnitVectors(t.c.set(0, 1, 0), t.b);
      },
    };
  },

  mochila(o, me) {
    const g = new T.Group();
    g.add(malha(geos().caixa, me.mochila, { pos: [0, -0.14, 0], esc: [0.3, 0.34, 0.16] }));
    g.add(malha(geos().caixa, me.estofado, { pos: [0, -0.2, 0.085], esc: [0.22, 0.14, 0.03] }));
    for (const x of [0.09, -0.09]) g.add(malha(geos().cilindroBaixo, me.cabo, { pos: [x, -0.01, 0], esc: [0.012, 0.08, 0.012] }));
    const t = tmp();
    return {
      obj: g,
      atualizar(S) {
        g.position.addVectors(S.mao.E, S.mao.D).multiplyScalar(0.5);
        t.b.subVectors(S.mao.E, S.mao.D).normalize();
        g.quaternion.setFromUnitVectors(t.c.set(1, 0, 0), t.b);
      },
    };
  },

  banco(o, me) {
    const g = new T.Group();
    const comp = o.comp || 1.2;
    const alt = o.alt || 0.45;
    const larg = o.larg || 0.3;
    g.position.set(...(o.p || [0, 0, 0]));
    g.rotation.y = (o.ry || 0) * GRAUS;
    // estrutura
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, alt * 0.45, 0], esc: [0.06, alt * 0.9, comp * 0.8] }));
    for (const z of [comp * 0.42, -comp * 0.42]) {
      g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.02, z], esc: [larg + 0.12, 0.04, 0.06] }));
      g.add(malha(geos().caixa, me.estrutura, { pos: [0, alt * 0.4, z], esc: [0.05, alt * 0.8, 0.05] }));
    }
    if (o.enc) {
      // assento + encosto inclinado (o encosto sobe para -Z)
      const assento = o.assento || 0.45;
      g.add(malha(geos().caixa, me.estofado, { pos: [0, alt, comp / 2 - assento / 2], esc: [larg, 0.08, assento] }));
      const enc = new T.Group();
      enc.position.set(0, alt, comp / 2 - assento - 0.02);
      enc.rotation.x = -o.enc * GRAUS;
      const ce = o.compEnc || 0.85;
      enc.add(malha(geos().caixa, me.estofado, { pos: [0, 0.0, -ce / 2], esc: [larg, 0.08, ce] }));
      enc.add(malha(geos().caixa, me.estrutura, { pos: [0, -0.06, -ce / 2], esc: [0.05, 0.04, ce * 0.9] }));
      g.add(enc);
      // apoio do encosto
      g.add(malha(geos().caixa, me.estrutura, { pos: [0, alt * 0.75, comp / 2 - assento - ce * 0.45], esc: [0.05, alt * 0.9 + Math.sin(o.enc * GRAUS) * ce * 0.6, 0.05] }));
    } else {
      g.add(malha(geos().caixa, me.estofado, { pos: [0, alt, 0], esc: [larg, 0.08, comp] }));
    }
    return { obj: g, atualizar() {} };
  },

  rack(o, me) {
    const g = new T.Group();
    g.position.set(...(o.p || [0, 0, 0]));
    const alt = o.alt || 1.25;
    const larg = o.larg || 0.56;
    for (const x of [larg, -larg]) {
      g.add(malha(geos().caixa, me.estrutura, { pos: [x, alt / 2, 0], esc: [0.05, alt, 0.05] }));
      g.add(malha(geos().caixa, me.escuro, { pos: [x, o.gancho || alt * 0.85, 0.04], esc: [0.06, 0.03, 0.1] }));
      g.add(malha(geos().caixa, me.estrutura, { pos: [x, 0.02, 0], esc: [0.09, 0.04, 0.45] }));
    }
    return { obj: g, atualizar() {} };
  },

  /** Polia: torre + roldana + cabo até a pegada (corda, barra ou triângulo). */
  polia(o, me) {
    const g = new T.Group();
    const topo = new T.Vector3(...o.topo);
    const base = new T.Vector3(topo.x, 0, topo.z + (o.atras || 0.12));
    // torre
    const altTorre = Math.max(topo.y + 0.25, 2.1);
    g.add(malha(geos().caixa, me.estrutura, { pos: [base.x, altTorre / 2, base.z + 0.08], esc: [0.5, altTorre, 0.12] }));
    g.add(malha(geos().caixa, me.escuro, { pos: [base.x, 0.45, base.z + 0.08], esc: [0.32, 0.6, 0.16] })); // pilha de pesos
    g.add(malha(geos().caixa, me.estrutura, { pos: [base.x, 0.02, base.z], esc: [0.7, 0.04, 0.6] }));
    if (topo.y > 1.2) g.add(malha(geos().caixa, me.estrutura, { pos: [topo.x, topo.y + 0.06, (topo.z + base.z + 0.08) / 2], esc: [0.08, 0.06, Math.abs(base.z + 0.08 - topo.z) + 0.1] }));
    g.add(malha(geos().cilindro, me.escuro, { pos: [topo.x, topo.y, topo.z], esc: [0.06, 0.04, 0.06], rot: [0, 0, Math.PI / 2] }));
    const cabo = malha(geos().cilindroBaixo, me.cabo, {});
    g.add(cabo);
    const pega = new T.Group();
    g.add(pega);
    const fios = [];
    let barra = null;
    if (o.pega === 'corda') {
      for (let i = 0; i < 2; i++) {
        const f = malha(geos().cilindroBaixo, me.cabo, {});
        g.add(f);
        fios.push(f);
      }
    } else if (o.pega === 'barra') {
      barra = malha(geos().cilindro, me.metal, { esc: [0.014, o.comp || 1.1, 0.014], rot: [0, 0, Math.PI / 2] });
      pega.add(barra);
      for (const s of [1, -1]) pega.add(malha(geos().cilindro, me.anilha, { pos: [s * ((o.comp || 1.1) / 2 - 0.14), 0, 0], esc: [0.02, 0.2, 0.02], rot: [0, 0, Math.PI / 2] }));
    } else {
      // triângulo (pegada fechada)
      pega.add(malha(geos().cilindro, me.metal, { esc: [0.014, 0.16, 0.014], rot: [0, 0, Math.PI / 2] }));
      pega.add(malha(geos().cilindro, me.metal, { pos: [0.05, 0.05, 0], esc: [0.01, 0.14, 0.01], rot: [0, 0, 0.8] }));
      pega.add(malha(geos().cilindro, me.metal, { pos: [-0.05, 0.05, 0], esc: [0.01, 0.14, 0.01], rot: [0, 0, -0.8] }));
    }
    const t = tmp();
    const ponto = new T.Vector3();
    return {
      obj: g,
      atualizar(S) {
        ponto.addVectors(S.mao.E, S.mao.D).multiplyScalar(0.5);
        if (o.pega === 'corda') {
          // nó da corda: um pouco acima das mãos, na direção da roldana
          t.b.subVectors(topo, ponto).normalize();
          const no = t.d.copy(ponto).addScaledVector(t.b, 0.16);
          hasteEntre(fios[0], no, S.mao.E, 0.011);
          hasteEntre(fios[1], no, S.mao.D, 0.011);
          hasteEntre(cabo, topo, no, 0.006);
        } else {
          pega.position.copy(ponto);
          t.b.subVectors(S.mao.E, S.mao.D).normalize();
          pega.quaternion.setFromUnitVectors(t.c.set(1, 0, 0), t.b);
          const ancora = o.pega === 'barra' ? ponto : t.d.copy(ponto).addScaledVector(t.a.subVectors(topo, ponto).normalize(), 0.09);
          hasteEntre(cabo, topo, ancora, 0.006);
        }
      },
    };
  },

  /** Leg press 45°: assento fixo e plataforma que acompanha os pés. */
  legpress(o, me) {
    const g = new T.Group();
    const u = new T.Vector3(0, Math.SQRT1_2, Math.SQRT1_2); // direção do trilho
    // assento e encosto
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.41, -0.02], esc: [0.5, 0.08, 0.42], rot: [-0.12, 0, 0] }));
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.665, -0.437], esc: [0.5, 0.08, 0.8], rot: [0.7, 0, 0] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.2, -0.22], esc: [0.4, 0.36, 0.7] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.45, -0.62], esc: [0.12, 0.8, 0.12] }));
    // trilhos (na linha por onde a plataforma corre)
    for (const x of [0.36, -0.36]) {
      const tr = malha(geos().caixa, me.estrutura, {});
      tr.scale.set(0.06, 1.25, 0.06);
      tr.position.set(x, 0.98, 0.4);
      tr.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), u);
      g.add(tr);
      g.add(malha(geos().caixa, me.estrutura, { pos: [x, 0.7, 0.86], esc: [0.07, 1.4, 0.07] }));
    }
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.04, 0.35], esc: [0.9, 0.08, 1.4] }));
    // plataforma
    const plat = new T.Group();
    plat.add(malha(geos().caixa, me.escuro, { esc: [0.62, 0.62, 0.05] }));
    plat.add(malha(geos().caixa, me.estrutura, { pos: [0, 0, 0.06], esc: [0.8, 0.12, 0.08] }));
    for (const x of [0.38, -0.38]) {
      plat.add(malha(geos().cilindro, me.metal, { pos: [x, 0.0, 0.16], esc: [0.022, 0.3, 0.022], rot: [Math.PI / 2, 0, 0] }));
      plat.add(malha(geos().cilindro, me.anilhaCor, { pos: [x, 0.0, 0.2], esc: [0.17, 0.04, 0.17], rot: [Math.PI / 2, 0, 0] }));
    }
    g.add(plat);
    const t = tmp();
    return {
      obj: g,
      atualizar(S) {
        // a sola fica na plataforma: tornozelo + 0.08 na direção do trilho
        t.b.addVectors(S.tornozelo.E, S.tornozelo.D).multiplyScalar(0.5);
        plat.position.copy(t.b).addScaledVector(u, 0.105).add(t.d.set(0, 0.04, -0.04));
        plat.quaternion.setFromUnitVectors(t.c.set(0, 0, 1), u);
      },
    };
  },

  /** Cadeira extensora: rolo na frente das canelas. */
  extensora(o, me) {
    const g = new T.Group();
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.52, 0.18], esc: [0.46, 0.08, 0.5] }));
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.86, -0.1], esc: [0.46, 0.62, 0.08], rot: [-0.18, 0, 0] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.26, 0.15], esc: [0.36, 0.48, 0.5] }));
    for (const x of [0.29, -0.29]) g.add(malha(geos().cilindro, me.metal, { pos: [x, 0.5, 0.2], esc: [0.016, 0.3, 0.016], rot: [Math.PI / 2, 0, 0] }));
    const rolo = malha(geos().cilindro, me.estofado, { esc: [0.05, 0.38, 0.05], rot: [0, 0, Math.PI / 2] });
    const braco = malha(geos().cilindroBaixo, me.estrutura, {});
    const pivo = new T.Vector3(0.26, 0.56, 0.46);
    g.add(rolo, braco, malha(geos().cilindro, me.escuro, { pos: [0.26, 0.56, 0.46], esc: [0.045, 0.06, 0.045], rot: [0, 0, Math.PI / 2] }));
    const t = tmp();
    return {
      obj: g,
      atualizar(S) {
        t.b.addVectors(S.tornozelo.E, S.tornozelo.D).multiplyScalar(0.5);
        // rolo à frente/acima do tornozelo (lado da frente da canela)
        t.d.addVectors(S.canelaFrente.E, S.canelaFrente.D).normalize();
        rolo.position.copy(t.b).addScaledVector(t.d, 0.085).add(t.a.subVectors(S.joelho.E, S.tornozelo.E).normalize().multiplyScalar(0.05));
        t.c.set(pivo.x, pivo.y, pivo.z);
        t.a.set(0.26, rolo.position.y, rolo.position.z);
        hasteEntre(braco, t.c, t.a, 0.02);
      },
    };
  },

  /** Mesa flexora: deitado de bruços, rolo atrás dos tornozelos. */
  flexora(o, me) {
    const g = new T.Group();
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.62, 0.3], esc: [0.42, 0.08, 1.2] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.3, 0.3], esc: [0.3, 0.56, 0.9] }));
    for (const x of [0.25, -0.25]) g.add(malha(geos().cilindro, me.metal, { pos: [x, 0.62, 0.95], esc: [0.016, 0.16, 0.016] }));
    const rolo = malha(geos().cilindro, me.estofado, { esc: [0.05, 0.36, 0.05], rot: [0, 0, Math.PI / 2] });
    const braco = malha(geos().cilindroBaixo, me.estrutura, {});
    const pivo = new T.Vector3(0.25, 0.66, -0.36);
    g.add(rolo, braco, malha(geos().cilindro, me.escuro, { pos: [0.25, 0.66, -0.36], esc: [0.045, 0.06, 0.045], rot: [0, 0, Math.PI / 2] }));
    const t = tmp();
    return {
      obj: g,
      atualizar(S) {
        t.b.addVectors(S.tornozelo.E, S.tornozelo.D).multiplyScalar(0.5);
        t.d.addVectors(S.canelaFrente.E, S.canelaFrente.D).normalize().multiplyScalar(-1);
        rolo.position.copy(t.b).addScaledVector(t.d, 0.08);
        t.c.copy(pivo);
        t.a.set(0.25, rolo.position.y, rolo.position.z);
        hasteEntre(braco, t.c, t.a, 0.02);
      },
    };
  },

  /** Voador (peck deck): pegadas verticais que seguem as mãos. */
  voador(o, me) {
    const g = new T.Group();
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.47, 0.02], esc: [0.42, 0.08, 0.42] }));
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.98, -0.2], esc: [0.36, 0.78, 0.08] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.23, -0.05], esc: [0.3, 0.44, 0.5] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 1.0, -0.3], esc: [0.12, 2.0, 0.12] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 1.5, -0.2], esc: [0.56, 0.08, 0.24] }));
    for (const x of [0.21, -0.21]) g.add(malha(geos().cilindro, me.escuro, { pos: [x, 1.48, -0.1], esc: [0.05, 0.08, 0.05] }));
    const pegas = {};
    const bracos = {};
    for (const s of ['E', 'D']) {
      pegas[s] = malha(geos().cilindro, me.escuro, { esc: [0.022, 0.22, 0.022] });
      bracos[s] = malha(geos().cilindroBaixo, me.estrutura, {});
      g.add(pegas[s], bracos[s]);
    }
    const t = tmp();
    return {
      obj: g,
      atualizar(S) {
        for (const s of ['E', 'D']) {
          pegas[s].position.copy(S.mao[s]);
          const x = s === 'E' ? 0.21 : -0.21;
          t.c.set(x, 1.48, -0.1);
          t.a.copy(S.mao[s]).add(t.d.set(0, 0.11, 0));
          hasteEntre(bracos[s], t.c, t.a, 0.024);
        }
      },
    };
  },

  /** Puxada / barra fixa: estrutura com a barra no alto. */
  barraFixa(o, me) {
    const g = new T.Group();
    const y = o.y || 2.25;
    const larg = o.larg || 0.75;
    g.add(malha(geos().cilindro, me.metal, { pos: [0, y, 0], esc: [0.016, larg * 2 + 0.1, 0.016], rot: [0, 0, Math.PI / 2] }));
    for (const x of [larg, -larg]) {
      g.add(malha(geos().caixa, me.estrutura, { pos: [x, y / 2 + 0.05, -0.12], esc: [0.06, y + 0.1, 0.06] }));
      g.add(malha(geos().caixa, me.estrutura, { pos: [x, y, -0.06], esc: [0.05, 0.05, 0.14] }));
      g.add(malha(geos().caixa, me.estrutura, { pos: [x, 0.02, -0.12], esc: [0.1, 0.04, 0.7] }));
    }
    return { obj: g, atualizar() {} };
  },

  assentoPuxada(o, me) {
    const g = new T.Group();
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.47, 0], esc: [0.42, 0.08, 0.4] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.23, 0], esc: [0.12, 0.44, 0.12] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.02, 0], esc: [0.5, 0.04, 0.5] }));
    if (o.apoio) for (const x of [0.13, -0.13]) g.add(malha(geos().cilindro, me.estofado, { pos: [x, 0.66, 0.36], esc: [0.055, 0.2, 0.055], rot: [0, 0, Math.PI / 2] }));
    return { obj: g, atualizar() {} };
  },

  apoioPes(o, me) {
    const g = new T.Group();
    g.position.set(...(o.p || [0, 0, 0.78]));
    g.add(malha(geos().caixa, me.escuro, { pos: [0, 0.28, 0], esc: [0.5, 0.38, 0.05], rot: [-0.35, 0, 0] }));
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.06, 0.05], esc: [0.5, 0.12, 0.24] }));
    return { obj: g, atualizar() {} };
  },

  colchonete(o, me) {
    const g = new T.Group();
    g.add(malha(geos().caixa, me.tapete, { pos: [0, 0.006, o.z || 0], esc: [o.larg || 0.66, 0.012, o.comp || 1.9], sombra: false }));
    return { obj: g, atualizar() {} };
  },

  degrau(o, me) {
    const g = new T.Group();
    g.add(malha(geos().caixa, me.estrutura, { pos: [0, 0.05, -0.02], esc: [0.7, 0.1, 0.34] }));
    g.add(malha(geos().caixa, me.estofado, { pos: [0, 0.1, -0.02], esc: [0.7, 0.006, 0.34], sombra: false }));
    return { obj: g, atualizar() {} };
  },
};

// -------------------------------------------------------------
// O PALCO (renderizador + cena + câmera + controles)
// -------------------------------------------------------------
const VISTAS = {
  frente: { az: 0, el: 10 },
  lado: { az: 90, el: 8 },
  tres: { az: 38, el: 16 },
  costas: { az: 180, el: 12 },
  cima: { az: 30, el: 55 },
};

class Palco {
  constructor() {
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.setClearColor(0x000000, 0);
    this.r = r;
    this.canvas = r.domElement;
    this.canvas.className = 'g3d-tela';
    this.cena = new T.Scene();
    this.cam = new T.PerspectiveCamera(32, 1, 0.05, 60);
    this.me = materiaisEquip();
    this._luzes();
    this._chao();
    this.cores = coresDoJogador();
    this.boneco = construirBoneco(this.cores);
    this.cena.add(this.boneco.raiz);
    this.equip = new T.Group();
    this.cena.add(this.equip);
    this.equipAtivos = [];
    this.mov = null;
    this.t = 0;
    this.velocidade = 1;
    this.tocando = true;
    this.destacar = true;
    this.giro360 = false;
    this.orb = { az: 0.6, el: 0.25, dist: 3.4, alvo: new T.Vector3(0, 0.9, 0) };
    this.orbAlvo = { ...this.orb, alvo: this.orb.alvo.clone() };
    this.vel = { az: 0, el: 0 };
    this.brilho = 0;
    this.S = this._estadoVazio();
    this.W = { alvo: new T.Vector3(), polo: new T.Vector3(), frente: new T.Vector3(), canela: new T.Vector3(), pe: new T.Vector3(), eixo: new T.Vector3(), cima: new T.Vector3(), aux: new T.Vector3() };
    this.ao = null; // callback por quadro (interface)
    this._quadro = this._quadro.bind(this);
    this.rodando = false;
    this.container = null;
    this._ligarToque();
  }

  _estadoVazio() {
    const par = () => ({ E: new T.Vector3(), D: new T.Vector3() });
    return {
      mao: par(), punho: par(), cotovelo: par(), ombro: par(), quadril: par(), joelho: par(), tornozelo: par(),
      antebracoDir: par(), maoX: par(), canelaFrente: par(), polo: par(),
    };
  }

  _luzes() {
    const css = getComputedStyle(document.documentElement);
    const c1 = new T.Color((css.getPropertyValue('--roxo') || '#7c3aed').trim() || '#7c3aed');
    const c2 = new T.Color((css.getPropertyValue('--ciano') || '#06b6d4').trim() || '#06b6d4');
    this.corTema = [c1, c2];
    this.cena.add(new T.HemisphereLight(0xe6ebff, 0x2b2342, 1.15));
    const chave = new T.DirectionalLight(0xffffff, 2.3);
    chave.position.set(2.2, 4.6, 3.1);
    chave.castShadow = true;
    chave.shadow.mapSize.set(1024, 1024);
    const sc = chave.shadow.camera;
    sc.left = -2.2;
    sc.right = 2.2;
    sc.top = 2.6;
    sc.bottom = -1.6;
    sc.near = 0.5;
    sc.far = 12;
    chave.shadow.bias = -0.0005;
    chave.shadow.normalBias = 0.025;
    chave.shadow.radius = 4;
    this.cena.add(chave);
    const contorno = new T.DirectionalLight(c2, 1.7);
    contorno.position.set(-2.6, 2.4, -3);
    this.cena.add(contorno);
    const preenche = new T.DirectionalLight(c1, 0.9);
    preenche.position.set(3, 1.2, -2.6);
    this.cena.add(preenche);
    const frente = new T.DirectionalLight(0xffffff, 0.45);
    frente.position.set(-2.5, 1.4, 2.5);
    this.cena.add(frente);
  }

  _chao() {
    const [c1, c2] = this.corTema;
    const tam = 512;
    const cv = document.createElement('canvas');
    cv.width = cv.height = tam;
    const g = cv.getContext('2d');
    const meio = tam / 2;
    const hex = (c, a) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
    const grad = g.createRadialGradient(meio, meio, 0, meio, meio, meio);
    grad.addColorStop(0, hex(c1, 0.42));
    grad.addColorStop(0.45, hex(c2, 0.16));
    grad.addColorStop(1, hex(c2, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, tam, tam);
    g.strokeStyle = hex(c2, 0.38);
    for (let i = 1; i <= 4; i++) {
      g.lineWidth = i === 4 ? 3 : 1.4;
      g.globalAlpha = 1 - i * 0.18;
      g.beginPath();
      g.arc(meio, meio, (meio * i) / 4.4, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 0.18;
    g.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      const p = meio + (i * meio) / 6.5;
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, tam);
      g.moveTo(0, p);
      g.lineTo(tam, p);
      g.stroke();
    }
    // apaga a grade fora do círculo
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    const mascara = g.createRadialGradient(meio, meio, meio * 0.55, meio, meio, meio);
    mascara.addColorStop(0, 'rgba(0,0,0,1)');
    mascara.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mascara;
    g.fillRect(0, 0, tam, tam);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    const disco = new T.Mesh(new T.CircleGeometry(2.6, 64), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    disco.rotation.x = -Math.PI / 2;
    disco.position.y = 0.001;
    this.cena.add(disco);
    const sombra = new T.Mesh(new T.CircleGeometry(2.6, 48), new T.ShadowMaterial({ opacity: 0.42 }));
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = 0.002;
    sombra.receiveShadow = true;
    this.cena.add(sombra);
  }

  /** Cores do personagem mudaram? Reconstrói o boneco. */
  atualizarCores() {
    const c = coresDoJogador();
    if (JSON.stringify(c) === JSON.stringify(this.cores)) return;
    this.cores = c;
    this.cena.remove(this.boneco.raiz);
    this.boneco = construirBoneco(c);
    this.cena.add(this.boneco.raiz);
  }

  // ---------- movimento ----------
  usar(def, { manterCamera = false } = {}) {
    this.mov = prepararMovimento(def);
    this.t = 0;
    for (const e of this.equipAtivos) this.equip.remove(e.obj);
    this.equipAtivos = (def.props || []).map((o) => {
      const e = EQUIP[o.t](o, this.me);
      this.equip.add(e.obj);
      return e;
    });
    const cam = def.cam || {};
    this.camPadrao = {
      az: (cam.az ?? 38) * GRAUS,
      el: (cam.el ?? 14) * GRAUS,
      dist: cam.dist || 3.4,
      alvo: new T.Vector3(...(cam.alvo || [0, 0.9, 0])),
    };
    if (!manterCamera) {
      this.orbAlvo = { ...this.camPadrao, alvo: this.camPadrao.alvo.clone() };
      this.orb = { ...this.camPadrao, alvo: this.camPadrao.alvo.clone() };
    } else {
      this.orbAlvo.alvo.copy(this.camPadrao.alvo);
      this.orbAlvo.dist = this.camPadrao.dist;
    }
    this.vel.az = this.vel.el = 0;
    this._aplicar(0);
  }

  vista(nome) {
    this.giro360 = nome === '360';
    if (nome === '360') return;
    const v = VISTAS[nome];
    if (!v) return;
    // vai pelo caminho mais curto até o ângulo pedido
    let az = v.az * GRAUS;
    const atual = this.orb.az;
    while (az - atual > Math.PI) az -= Math.PI * 2;
    while (az - atual < -Math.PI) az += Math.PI * 2;
    this.orbAlvo.az = az;
    this.orbAlvo.el = v.el * GRAUS;
    this.orbAlvo.dist = this.camPadrao ? this.camPadrao.dist : 3.4;
  }
  recentrar() {
    if (!this.camPadrao) return;
    this.giro360 = false;
    let az = this.camPadrao.az;
    while (az - this.orb.az > Math.PI) az -= Math.PI * 2;
    while (az - this.orb.az < -Math.PI) az += Math.PI * 2;
    this.orbAlvo = { ...this.camPadrao, az, alvo: this.camPadrao.alvo.clone() };
  }

  /** Calcula a pose no tempo t e posiciona boneco e equipamentos. */
  _aplicar(t, fixo = null) {
    const p = this.mov;
    if (!p) return null;
    const { s, prog, ciclo, i } = fixo === null ? trecho(p, t) : { s: [fixo, fixo, 1, '', 0.8], prog: 0, ciclo: 0, i: 0 };
    const e = s[0] === s[1] ? 0 : suave(prog);
    const A = p.kf[s[0]];
    const B = p.kf[s[1]];
    const salto = s[5] ? Math.sin(Math.PI * prog) * s[5] : 0;
    const b = this.boneco;
    const W = this.W;

    // tronco
    const pel = lerpV(A.pel, B.pel, e);
    b.pelve.position.set(pel[0], pel[1] + salto, pel[2]);
    const pr = lerpV(A.pr, B.pr, e);
    b.pelve.rotation.set(pr[0] * GRAUS, pr[1] * GRAUS, pr[2] * GRAUS, 'YXZ');
    const esp = lerpV(A.esp, B.esp, e);
    b.cintura.rotation.set(esp[0] * 0.5 * GRAUS, esp[1] * 0.5 * GRAUS, esp[2] * 0.5 * GRAUS, 'YXZ');
    b.peito.rotation.copy(b.cintura.rotation);
    const cab = lerpV(A.cab, B.cab, e);
    b.pescoco.rotation.set(cab[0] * 0.4 * GRAUS, cab[1] * 0.4 * GRAUS, cab[2] * 0.4 * GRAUS, 'YXZ');
    b.cabeca.rotation.set(cab[0] * 0.6 * GRAUS, cab[1] * 0.6 * GRAUS, cab[2] * 0.6 * GRAUS, 'YXZ');
    const omb = lerpV(A.omb, B.omb, e);
    b.ombro.E.position.set(M.ombro[0], M.ombro[1] + omb[0], M.ombro[2] + omb[1]);
    b.ombro.D.position.set(-M.ombro[0], M.ombro[1] + omb[0], M.ombro[2] + omb[1]);
    b.raiz.updateMatrixWorld(true);

    const S = this.S;
    for (const lado of ['E', 'D']) {
      // ----- braço -----
      b.ombro[lado].getWorldPosition(S.ombro[lado]);
      const alvoMao = this._alvo(A, B, e, 'm' + lado, A.mRef, B.mRef, lado, S.ombro[lado], salto, W.alvo);
      const polo = W.polo.fromArray(lerpV(A['c' + lado], B['c' + lado], e)).normalize();
      ik2(S.ombro[lado], alvoMao, M.braco, L_BRACO2, polo, S.cotovelo[lado], S.mao[lado], S.polo[lado]);
      const L = b.lados[lado];
      const frenteBraco = W.frente.copy(S.polo[lado]).multiplyScalar(-1);
      orientar(L.braco, S.ombro[lado], S.cotovelo[lado], frenteBraco);
      S.antebracoDir[lado].subVectors(S.mao[lado], S.cotovelo[lado]).normalize();
      S.punho[lado].copy(S.cotovelo[lado]).addScaledVector(S.antebracoDir[lado], M.antebraco);
      orientar(L.antebraco, S.cotovelo[lado], S.punho[lado], frenteBraco);
      basear(L.mao, S.punho[lado], S.antebracoDir[lado], frenteBraco);
      S.maoX[lado].set(1, 0, 0).applyQuaternion(L.mao.quaternion);

      // ----- perna -----
      b.quadril[lado].getWorldPosition(S.quadril[lado]);
      const alvoPe = this._alvo(A, B, e, 'p' + lado, A.pRef, B.pRef, lado, S.quadril[lado], salto, W.alvo);
      const poloJ = W.polo.fromArray(lerpV(A['j' + lado], B['j' + lado], e)).normalize();
      const P = S.canelaFrente[lado];
      ik2(S.quadril[lado], alvoPe, M.coxa, M.canela, poloJ, S.joelho[lado], S.tornozelo[lado], P);
      orientar(L.coxa, S.quadril[lado], S.joelho[lado], P);
      orientar(L.canela, S.joelho[lado], S.tornozelo[lado], P);
      // pé: direção pedida ou perpendicular à canela
      const canela = W.canela.subVectors(S.tornozelo[lado], S.joelho[lado]).normalize();
      const dirPe = W.pe;
      const dpA = A['dp' + lado];
      const dpB = B['dp' + lado];
      if (dpA && dpB && !A.dpLivre && !B.dpLivre) dirPe.fromArray(lerpV(dpA, dpB, e)).normalize();
      else {
        const eixo = W.eixo.crossVectors(P, canela).normalize();
        dirPe.copy(canela).applyAxisAngle(eixo, -80 * GRAUS);
      }
      const cima = W.cima.copy(canela).multiplyScalar(-1);
      basear(L.pe, S.tornozelo[lado], dirPe, cima);
    }
    for (const eq of this.equipAtivos) eq.atualizar(S);

    // músculos
    const esforco = s[4] ?? 0.6;
    return { fase: s[3] || '', dur: s[2], prog, ciclo, i, esforco, pausa: s[0] === s[1], cicloProg: (t % p.dur) / p.dur };
  }

  /**
   * Alvo de mão/pé no mundo. Se os dois quadros usam o mesmo espaço,
   * interpola os parâmetros (arcos ficam arcos); se não, interpola no mundo.
   */
  _alvo(A, B, e, chave, refA, refB, lado, raizJunta, salto, out) {
    const va = A[chave];
    const vb = B[chave];
    if (refA === refB) {
      this._paraMundo(lerpV(va, vb, e), refA, lado, raizJunta, out);
    } else {
      this._paraMundo(va, refA, lado, raizJunta, out);
      const o2 = this._paraMundo(vb, refB, lado, raizJunta, this.W.aux);
      out.lerp(o2, e);
    }
    if (salto && (refA === 'w' || refB === 'w')) out.y += salto;
    return out;
  }

  _paraMundo(v, ref, lado, raizJunta, out) {
    const b = this.boneco;
    if (ref === 'peito') return b.peito.localToWorld(out.set(v[0], v[1], v[2]));
    if (ref === 'pelve') return b.pelve.localToWorld(out.set(v[0], v[1], v[2]));
    if (ref === 'arco' || ref === 'arcoW') {
      // [azimute, elevação (0 = pendurado, 180 = acima da cabeça), alcance]
      const a = v[0] * GRAUS;
      const el = v[1] * GRAUS;
      out.set(Math.sin(el) * Math.sin(a), -Math.cos(el), Math.sin(el) * Math.cos(a));
      if (ref === 'arco') out.applyQuaternion(b.peito.getWorldQuaternion(tmp().q));
      return out.multiplyScalar(v[2]).add(raizJunta);
    }
    return out.set(v[0], v[1], v[2]);
  }

  _musculos(dt, info) {
    const b = this.boneco;
    const musc = (this.mov && this.mov.def.musc) || {};
    const alvo = info ? info.esforco : 0.5;
    this.brilho += (alvo - this.brilho) * Math.min(1, dt * 6);
    const pulso = this.brilho;
    const cor = this._cor || (this._cor = new T.Color());
    for (const g in b.musculos) {
      const w = this.destacar ? musc[g] || 0 : 0;
      for (const { malha: m, base } of b.musculos[g]) {
        if (!w) {
          if (m.userData.aceso) {
            m.material.color.copy(base);
            m.material.emissive.setRGB(0, 0, 0);
            m.userData.aceso = false;
          }
          continue;
        }
        const hl = w >= 0.75 ? PRINCIPAL : SECUNDARIO;
        const forca = w >= 0.75 ? 0.62 + 0.38 * pulso : 0.4 + 0.3 * pulso;
        cor.set(hl);
        m.material.color.copy(base).lerp(cor, forca);
        m.material.emissive.set(hl).multiplyScalar((w >= 0.75 ? 0.18 : 0.08) + 0.42 * pulso * w);
        m.userData.aceso = true;
      }
    }
  }

  // ---------- câmera ----------
  _camera(dt) {
    const o = this.orb;
    const a = this.orbAlvo;
    if (this.giro360 && !this._arrastando) a.az += dt * 0.55;
    if (!this._arrastando && (Math.abs(this.vel.az) > 1e-4 || Math.abs(this.vel.el) > 1e-4)) {
      a.az += this.vel.az;
      a.el += this.vel.el;
      const k = Math.pow(0.0025, dt); // inércia suave
      this.vel.az *= k;
      this.vel.el *= k;
    }
    a.el = Math.min(1.35, Math.max(-0.08, a.el));
    a.dist = Math.min(7.5, Math.max(1.3, a.dist));
    const k = 1 - Math.pow(0.0008, dt);
    o.az += (a.az - o.az) * k;
    o.el += (a.el - o.el) * k;
    o.dist += (a.dist - o.dist) * k;
    o.alvo.lerp(a.alvo, k);
    const ce = Math.cos(o.el);
    const dist = o.dist * (this.fatorDist || 1);
    this.cam.position.set(o.alvo.x + dist * Math.sin(o.az) * ce, o.alvo.y + dist * Math.sin(o.el), o.alvo.z + dist * Math.cos(o.az) * ce);
    this.cam.lookAt(o.alvo);
  }

  _ligarToque() {
    const c = this.canvas;
    c.style.touchAction = 'none';
    const pts = new Map();
    let pinca = 0;
    let ultimoToque = 0;
    let moveu = 0;
    const abaixo = (e) => {
      c.setPointerCapture && c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this._arrastando = true;
      this.vel.az = this.vel.el = 0;
      moveu = 0;
      if (pts.size === 2) {
        const [p1, p2] = [...pts.values()];
        pinca = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      }
      this._interagiu && this._interagiu();
    };
    const move = (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      moveu += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1) {
        const daz = -dx * 0.0105;
        const del = dy * 0.007;
        this.orbAlvo.az += daz;
        this.orbAlvo.el += del;
        this.vel.az = daz * 0.9;
        this.vel.el = del * 0.9;
        if (Math.abs(dx) > 1) this.giro360 = false;
      } else if (pts.size === 2) {
        const [p1, p2] = [...pts.values()];
        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (pinca > 0 && d > 0) this.orbAlvo.dist *= pinca / d;
        pinca = d;
        this.vel.az = this.vel.el = 0;
      }
    };
    const acima = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinca = 0;
      if (!pts.size) {
        this._arrastando = false;
        const agora = performance.now();
        if (moveu < 8) {
          if (agora - ultimoToque < 320) {
            this.recentrar();
            ultimoToque = 0;
          } else ultimoToque = agora;
        }
      }
    };
    c.addEventListener('pointerdown', abaixo);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', acima);
    c.addEventListener('pointercancel', acima);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.orbAlvo.dist *= Math.exp(e.deltaY * 0.0012);
    }, { passive: false });
  }

  // ---------- tela ----------
  anexar(container) {
    this.container = container;
    container.appendChild(this.canvas);
    this.atualizarCores();
    this._redimensionar();
    if (!this._obs && 'ResizeObserver' in window) {
      this._obs = new ResizeObserver(() => this._redimensionar());
    }
    this._obs && this._obs.observe(container);
    this.iniciar();
  }
  desanexar() {
    this.parar();
    if (this._obs && this.container) this._obs.unobserve(this.container);
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    this.container = null;
  }
  _redimensionar() {
    if (!this.container) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setSize(w, h, false);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    const asp = w / h;
    this.cam.aspect = asp;
    this.cam.fov = 34;
    // tela em pé (celular): afasta a câmera para o corpo e o aparelho caberem na largura
    this.fatorDist = asp < 1 ? Math.min(1.6, 1 / asp) : 1;
    // sobe um pouco o boneco na tela (embaixo ficam os botões de vista)
    this.cam.setViewOffset(w, h, 0, Math.round(h * 0.06), w, h);
    this.cam.updateProjectionMatrix();
  }
  iniciar() {
    if (this.rodando) return;
    this.rodando = true;
    this._ult = performance.now();
    requestAnimationFrame(this._quadro);
  }
  parar() {
    this.rodando = false;
  }
  _quadro(agora) {
    if (!this.rodando) return;
    requestAnimationFrame(this._quadro);
    if (document.hidden) {
      this._ult = agora;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (agora - this._ult) / 1000));
    this._ult = agora;
    if (this.tocando) this.t += dt * this.velocidade;
    const info = this._aplicar(this.t);
    this._musculos(dt, info);
    this._camera(dt);
    this.r.render(this.cena, this.cam);
    if (this.ao && info) this.ao(info);
  }

  /** Imagem estática de um exercício (para listas). */
  miniatura(def, w = 160, h = 160) {
    if (this.rodando && this.container) return null; // a tela 3D está aberta
    return this._renderMini(def, w, h);
  }

  /**
   * Várias miniaturas com a tela 3D aberta (quando algo a cobre):
   * pausa, desenha uma por vez e devolve tudo como estava.
   */
  async miniaturasEmLote(lista, aoGerar) {
    this._cancelar = false;
    const salvo = {
      def: this.mov && this.mov.def, t: this.t, rodando: this.rodando, camPadrao: this.camPadrao,
      orb: { ...this.orb, alvo: this.orb.alvo.clone() }, orbAlvo: { ...this.orbAlvo, alvo: this.orbAlvo.alvo.clone() },
    };
    this.parar();
    for (const [id, def] of lista) {
      if (this._cancelar) break;
      let url = null;
      try {
        url = this._renderMini(def, 132, 132);
      } catch (_) {}
      aoGerar(id, url);
      await new Promise((r) => setTimeout(r, 12));
    }
    if (salvo.def) this.usar(salvo.def, { manterCamera: true });
    Object.assign(this, { t: salvo.t, orb: salvo.orb, orbAlvo: salvo.orbAlvo, camPadrao: salvo.camPadrao });
    this._redimensionar();
    if (salvo.rodando && this.container) this.iniciar();
  }
  cancelarLote() {
    this._cancelar = true;
  }

  _renderMini(def, w, h) {
    this.usar(def);
    const p = this.mov;
    // tempo do quadro de capa: meio do primeiro trecho com movimento
    let tCapa = 0;
    const capa = def.capa ?? 1;
    for (const s of p.seq) {
      if (s[1] === capa && s[0] !== s[1]) {
        tCapa += s[2];
        break;
      }
      tCapa += s[2];
    }
    const info = this._aplicar(Math.max(0, tCapa - 0.001));
    this.brilho = 0.8;
    this._musculos(1, info ? { ...info, esforco: 0.8 } : null);
    const az = (def.cam && def.cam.capaAz) ?? (def.cam && def.cam.az) ?? 38;
    this.orb = { ...this.camPadrao, az: az * GRAUS, dist: this.camPadrao.dist * 0.92, alvo: this.camPadrao.alvo.clone() };
    this.orbAlvo = { ...this.orb, alvo: this.orb.alvo.clone() };
    this.r.setPixelRatio(2);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = 34;
    this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
    const fator = this.fatorDist;
    this.fatorDist = 1;
    this._camera(0);
    this.fatorDist = fator;
    this.r.render(this.cena, this.cam);
    let url = null;
    try {
      url = this.canvas.toDataURL('image/png');
    } catch (_) {}
    return url;
  }
}
