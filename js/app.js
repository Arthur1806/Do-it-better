// =============================================================
// app.js — ponto de entrada. Carrega os dados, mostra o questionário
// na primeira entrada, registra as abas, cuida da virada do dia, do
// botão "+", das celebrações (nível, medalhas, personagens), dos
// combos, dos avisos na barra de abas e do service worker (offline).
// =============================================================

import * as Store from './store.js';
import { on, hojeKey } from './utils.js';
import { fecharDias, atualizarMelhoresSequencias, resumoRotina } from './historico.js';
import { recalcularXP } from './xp.js';
import { verificarConquistas } from './conquistas.js';
import { verificarPersonagens, companheiro, estagioDoNivel, novosNaColecao, avatarHTML } from './personagens.js';
import { MUTACOES } from './mutacao.js';
import { verificarVisual, avatarSVG, fisicoAtual, personagemHTML } from './visual.js';
import { abrirEditorPersonagem, celebrarVisual } from './telas-personagem.js';
import { estadoPet, atualizarPet } from './pet.js';
import { atualizarLiga, missoesParaResgatar, bauDisponivel } from './missoes.js';
import { desafiosParaResgatar } from './desafios.js';
import { aplicarTemaCor } from './loja.js';
import { abrirOnboarding } from './onboarding.js';
import { registrarAba, irPara, renderizarAtual, abaAtual } from './nav.js';
import { abrirSheet, toast, flutuarXP, celebrar, vibrar } from './ui.js';
import { tocar } from './sons.js';
import * as painel from './painel.js';
import * as rotina from './rotina.js';
import * as pendencias from './pendencias.js';
import * as tarefas from './tarefas.js';
import * as treinos from './treinos.js';
import * as abaTreinos from './aba-treinos.js';
import * as dieta from './dieta.js';
import * as petaba from './petaba.js';
import * as perfil from './perfil.js';
import * as social from './social.js';
import { iniciarSync } from './sync.js';
import * as Nuvem from './nuvem.js';
import { verificarAdmin, manterMaximo } from './admin.js';
import { deveSugerirInstalar, mostrarTelaInstalar } from './instalar.js';
import { deveMostrarResumo, resumoDeOntemHTML } from './jornada.js';
import { abrirNotas } from './extras.js';
import { contagens } from './pendencias.js';

// ---------- 1. Dados ----------
Store.carregar();
const d = Store.dados();
recalcularXP(); // garante a integridade do total de XP
fecharDias(); // fecha os dias que passaram desde a última abertura (e usa escudos)
atualizarPet(); // fome e sede andam com o relógio, mesmo com o app fechado
painel.sincronizarBlocos();
atualizarMelhoresSequencias();
// Na abertura não celebramos o que já existia: só registramos.
verificarPersonagens();
verificarVisual();
atualizarLiga();
verificarConquistas();
Store.salvar({ silencioso: true });
Store.pedirArmazenamentoPersistente();
perfil.aplicarTema();
aplicarTemaCor();

// ---------- 2. Feedback de jogo ----------
let pronto = false; // evita celebrar durante a inicialização
let combo = 0;
let ultimoXP = 0;

on('xp', (l) => {
  if (l.xp <= 0) return;
  flutuarXP(l.xp);
  if (!pronto) return;
  // COMBO: concluir coisas em sequência rápida (até 45 s entre uma e outra)
  const agora = Date.now();
  combo = agora - ultimoXP < 45000 && ['rotina', 'check', 'pendencia', 'agua', 'refeicao'].includes(l.fonte) ? combo + 1 : 1;
  ultimoXP = agora;
  if (combo >= 2) {
    mostrarCombo(combo);
    tocar('combo', combo);
    if (combo > (d.stats.comboMax || 0)) d.stats.comboMax = combo;
  } else {
    tocar('check');
  }
});
const avisosLimite = new Set();
on('xp-limite', (x) => {
  if (!pronto) return;
  const chave = `${hojeKey()}:${x.fonte}:${x.base > 0 ? 'acao' : 'dia'}`;
  if (avisosLimite.has(chave)) return;
  avisosLimite.add(chave);
  toast(x.base > 0
    ? `⚖️ Cada ação de ${x.nome} rende no máximo ${x.porAcao} XP (regra justa do ranking).`
    : `⚖️ Limite diário de XP de ${x.nome} atingido (${x.porDia}). Continua valendo para a rotina, o pet e os desafios!`, { duracao: 4500 });
});
on('xp-removido', (l) => {
  if (l.xp > 0) flutuarXP(l.xp, { negativo: true });
  if (pronto) tocar('desfazer');
  combo = 0;
});
let fisicoVisto = fisicoAtual().n;
on('nivel', (info) => {
  if (!pronto) return;
  tocar('fanfarra');
  const p = companheiro();
  celebrar({ emoji: '🚀', titulo: `Nível ${info.nivel}!`, subtitulo: `Você agora é ${info.titulo}. Continue assim!` });
  // o nível novo pode liberar uma mutação do pet
  const m = MUTACOES.find((x) => x.nivel === info.nivel);
  if (m && (d.pet.mutacao || 0) < m.n) {
    celebrar({ emoji: avatarHTML(p, { tam: 'g', mutacao: m.n, estado: false }), titulo: `Mutação liberada: ${m.nome}!`, subtitulo: `Junte ${m.dna} 🧬 DNA nos desafios semanais e faça ${p.nome} mutar na aba Pet → Cuidar.` });
  }
  // o seu personagem também fica mais forte
  const f = fisicoAtual();
  if (f.n > fisicoVisto) {
    celebrar({ emoji: `<span class="celebra-personagem">${personagemHTML(d.avatar, { fisico: f.n })}</span>`, titulo: `Você ficou ${f.nome}!`, subtitulo: `${f.desc} Veja na aba Pet → Personagem.` });
  }
  fisicoVisto = f.n;
});
on('conquista', (c) => {
  if (!pronto) return;
  tocar('fanfarra');
  const premio = c.moedas ? ` +${c.moedas} 🪙` : '';
  celebrar({ emoji: c.tier ? `${c.emoji}${c.tier.emoji}` : c.emoji, titulo: c.tier ? `Medalha de ${c.tier.nome}!` : 'Medalha desbloqueada!', subtitulo: `${c.nome} — ${c.descricao}.${premio}` });
});
on('personagem', (p) => {
  if (!pronto) return;
  tocar('fanfarra');
  celebrar({ emoji: avatarHTML(p, { tam: 'g', estado: false }), titulo: 'Novo pet desbloqueado!', subtitulo: `${p.especie} entrou para a sua coleção. Adote na aba Pet → Coleção.` });
});
on('visual', (x) => {
  if (!pronto) return;
  tocar('fanfarra');
  celebrarVisual(x);
});
window.addEventListener('dib-erro-salvar', () => toast('Não foi possível salvar: armazenamento cheio? Exporte um backup.', { tipo: 'erro', duracao: 6000 }));

/** Selo "Combo xN" no topo da tela. */
let comboTimer = null;
function mostrarCombo(n) {
  let el = document.getElementById('combo');
  if (!el) {
    el = document.createElement('div');
    el.id = 'combo';
    el.className = 'combo';
    document.body.appendChild(el);
  }
  el.innerHTML = `<b>COMBO</b><strong>x${n}</strong>${n >= 5 ? '<span>🔥</span>' : ''}`;
  el.classList.remove('visivel');
  void el.offsetWidth;
  el.classList.add('visivel');
  vibrar(n >= 5 ? [10, 30, 10, 30, 10] : [10, 30, 10]);
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => el.classList.remove('visivel'), 1800);
}

// O documento nunca deve rolar (só as telas internas). Se o iOS deslocar a
// página (ex.: ao focar um campo), voltamos para o lugar ao fechar o teclado.
window.addEventListener('scroll', () => {
  const el = document.activeElement;
  const digitando = el && /INPUT|TEXTAREA|SELECT/.test(el.tagName);
  if (!digitando && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
}, { passive: true });
document.addEventListener('focusout', () => setTimeout(() => {
  const el = document.activeElement;
  if (!(el && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
}, 120));

// ---------- 3. Abas ----------
registrarAba('hoje', painel);
registrarAba('tarefas', tarefas);
registrarAba('treinos', abaTreinos); // Treino | Dieta
registrarAba('pet', petaba);
registrarAba('social', social);
registrarAba('perfil', perfil);
iniciarSync(); // nuvem: só faz algo se a pessoa tiver entrado na conta
// quem chega pelo navegador do celular: primeiro, instalar o app
if (deveSugerirInstalar()) {
  const conviteURL = (new URLSearchParams(location.search).get('amigo') || '').toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20);
  setTimeout(() => mostrarTelaInstalar({ convite: conviteURL }), 300);
}
document.addEventListener('dib-ir', (e) => irPara(e.detail.aba, e.detail));
window.addEventListener('dib-nuvem-baixou', () => {
  // o progresso veio de outro aparelho: redesenha tudo
  atualizarBadges();
  renderizarAtual();
});
// avisos de pedidos de amizade (a cada 2 minutos, só logado)
const checarPedidos = () => Nuvem.logado() && social.atualizarAvisos().then(() => atualizarBadges()).then(() => social.resgatarRecompensas()).catch(() => {});
setTimeout(checarPedidos, 2500);
setInterval(checarPedidos, 120000);
// modo admin (decidido pelo servidor): ao abrir, ao entrar na conta e a cada hora
const checarAdmin = () => verificarAdmin().then((sou) => sou && (atualizarBadges(), renderizarAtual())).catch(() => {});
setTimeout(checarAdmin, 3000);
Nuvem.aoMudarSessao(() => setTimeout(checarAdmin, 4000));
window.addEventListener('dib-nuvem-baixou', () => setTimeout(checarAdmin, 500));
setInterval(() => manterMaximo() && Store.salvar({ silencioso: true }), 3600000);

document.getElementById('tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-aba]');
  if (!b) return;
  vibrar(6);
  irPara(b.dataset.aba);
});

// Sempre que os dados mudam: verifica medalhas/personagens/liga e redesenha
Store.aoMudar(() => {
  const a = verificarPersonagens() | verificarVisual();
  const b = !!atualizarLiga();
  const c = verificarConquistas();
  if (a || b || c) Store.salvar({ silencioso: true });
  renderizarAtual();
  atualizarBadges();
});
document.addEventListener('dib-redesenhar', () => {
  renderizarAtual();
  atualizarBadges();
});
document.addEventListener('dib-redesenhar-badges', () => atualizarBadges());

// Botão "+" só aparece onde se cria coisa (Hoje, Tarefas e Treinos)
document.addEventListener('dib-aba', (e) => {
  document.getElementById('fab').classList.toggle('escondido', ['perfil', 'pet', 'social'].includes(e.detail));
  atualizarBadges();
});

/** Avisos (números e pontos) nos ícones da barra de abas. */
function atualizarBadges() {
  const r = resumoRotina(hojeKey());
  const c = contagens();
  const pend = c.hoje + c.atrasadas;
  const marcar = (aba, conteudo, alerta = false) => {
    const b = document.querySelector(`.tabbar [data-aba="${aba}"] .badge`);
    if (!b) return;
    b.textContent = conteudo === true ? '' : conteudo || '';
    b.classList.toggle('visivel', !!conteudo);
    b.classList.toggle('ponto', conteudo === true);
    b.classList.toggle('urgente', alerta);
  };
  const est = d.meta.onboardingFeito ? estadoPet() : {};
  const petPrecisa = est.faminto || est.sede || est.sujo || est.fraco || est.triste;
  const faltam = Math.max(0, r.total - r.feitos) + pend;
  marcar('hoje', bauDisponivel() || missoesParaResgatar() > 0 || desafiosParaResgatar() > 0 ? true : '');
  marcar('tarefas', faltam ? String(faltam) : '', c.atrasadas > 0);
  // ponto na aba Treinos: treino em andamento ou hora de uma refeição
  const refeicao = dieta.refeicaoAgora();
  marcar('treinos', d.treinos.emAndamento || refeicao ? true : '', !!refeicao && !d.treinos.emAndamento);
  marcar('pet', petPrecisa || novosNaColecao() + d.visualNovos.length > 0 ? true : '', !!petPrecisa);
  marcar('social', social.pedidosRecebidos() ? String(social.pedidosRecebidos()) : '');
  marcar('perfil', '');
  // ícone da aba Pet = o seu pet em pixel art
  const iconePet = document.querySelector('.tabbar [data-aba="pet"] .tab-pet');
  const p = companheiro();
  const chavePet = JSON.stringify([p.id, d.pet.skin]);
  if (iconePet && iconePet.dataset.chave !== chavePet) {
    iconePet.innerHTML = avatarHTML(p, { tam: 'p', estado: false });
    iconePet.dataset.chave = chavePet;
  }
  // ícone da aba Perfil = o seu personagem em pixel art
  const icone = document.querySelector('.tabbar [data-aba="perfil"] .tab-avatar');
  const chave = JSON.stringify([d.avatar, fisicoAtual().n]);
  if (icone && icone.dataset.chave !== chave) {
    icone.innerHTML = avatarSVG(d.avatar);
    icone.dataset.chave = chave;
  }
}

/** Avisa (uma vez) quando o pet perdeu um estágio de mutação por fome ou sede. */
function talvezAvisarPerdaMutacao() {
  const p = d.pet;
  if (!pronto || !p || !p.perdeuMutacaoEm || p.avisoPerda === p.perdeuMutacaoEm) return;
  p.avisoPerda = p.perdeuMutacaoEm;
  Store.salvar({ silencioso: true });
  const pet = companheiro();
  setTimeout(() => celebrar({
    emoji: avatarHTML(pet, { tam: 'g' }),
    titulo: `${pet.nome} perdeu a mutação 💔`,
    subtitulo: `Ele ficou sem comida ou água e voltou a ser ${estagioDoNivel().nome}. Alimente-o e junte DNA 🧬 para mutar de novo (agora pela metade do preço).`,
    rotulo: 'Vou cuidar dele',
  }), 1200);
}

/** Quem já usava o app vê uma vez o que mudou na versão 5. */
function talvezMostrarNovidadesV5() {
  if (!d.meta.novidadeV5 || !d.meta.onboardingFeito || !d.meta.avatarCriado) return false;
  setTimeout(() => abrirSheet({
    titulo: 'Versão 5: Evolução 🔥',
    html: `<div class="novidades">
      <p><b>📈 Jornada mais longa:</b> agora o nível máximo é o 50 — chegar lá leva cerca de um ano. Cada nível pede um pouco mais. Fique tranquilo: <b>você continua no mesmo nível</b> de antes.</p>
      <p><b>⭐ Prestígio:</b> no nível 50 você pode recomeçar a contagem e ganhar uma estrela (+5% de XP para sempre).</p>
      <p><b>🎯 Desafios semanais:</b> além dos 3 desafios do dia, toda segunda chegam 4 desafios da semana, mais difíceis e com prêmios maiores — inclusive <b>DNA 🧬</b>.</p>
      <p><b>🧬 Mutações do pet:</b> com nível e DNA, seu pet muta: <b>Mutante → Fera → Fera Suprema</b>, cada vez maior, mais bravo e pegando fogo. Mas cuidado: se a comida ou a água chegarem a zero, ele perde um estágio!</p>
      <p><b>🔥 Forma final:</b> no nível 50 o seu personagem vira <b>Lenda em Chamas</b>, com fogo de verdade em volta.</p>
      <p><b>👕 Personagem redesenhado:</b> boneco maior e com mais detalhes, roupas que aparecem de verdade e peças novas.</p>
      <button class="btn primario largo" data-fechar>Bora evoluir!</button>
    </div>`,
    aoMontar(corpo, fechar) {
      corpo.querySelector('[data-fechar]').addEventListener('click', fechar);
    },
  }), 900);
  d.meta.novidadeV5 = false;
  d.meta.novidadeV4 = false;
  Store.salvar({ silencioso: true });
  return true;
}

/** Quem já usava o app vê uma vez o que mudou na versão 4. */
function talvezMostrarNovidades() {
  if (talvezMostrarNovidadesV6()) return true;
  if (talvezMostrarNovidadesV5()) return true;
  if (!d.meta.novidadeV4 || !d.meta.onboardingFeito || !d.meta.avatarCriado) return false;
  setTimeout(() => abrirSheet({
    titulo: 'Novidades ✨',
    html: `<div class="novidades">
      <p><b>📋 Plano de hoje:</b> tudo o que é para fazer hoje (rotina, desafios, pendências e treino) numa lista só, em ordem de horário. Toque na caixinha <b>✓</b> para marcar.</p>
      <p><b>🧭 Abas organizadas:</b> <b>Tarefas</b> junta Rotina e Pendências; <b>Pet</b> junta cuidados, personagem, loja e coleção.</p>
      <p><b>🍖 Comida e água custam moedas:</b> o pet sente fome e sede com o tempo. Cumpra a rotina e as missões para ganhar moedas — sem moedas, sem comida!</p>
      <p><b>💪 Evolução física:</b> seu personagem fica mais forte a cada fase, até virar um guerreiro imparável com aura de energia.</p>
      <button class="btn primario largo" data-fechar>Bora!</button>
    </div>`,
    aoMontar(corpo, fechar) {
      corpo.querySelector('[data-fechar]').addEventListener('click', fechar);
    },
  }), 900);
  d.meta.novidadeV4 = false;
  Store.salvar({ silencioso: true });
  return true;
}

/** Resumo de ontem: 1x por dia, na primeira abertura. */
function talvezMostrarResumo(espera = 1100) {
  if (!deveMostrarResumo(d) || document.querySelector('.sheet-raiz, .celebracao-raiz, .instalar-raiz')) return false;
  d.meta.resumoVisto = hojeKey();
  Store.salvar({ silencioso: true });
  setTimeout(() => abrirSheet({
    titulo: 'Resumo de ontem',
    html: resumoDeOntemHTML(),
    aoMontar(corpo, fechar) {
      corpo.querySelector('[data-fechar-resumo]').addEventListener('click', fechar);
    },
  }), espera);
  return true;
}

/** Quem já usava o app vê uma vez o que mudou na versão 6. */
function talvezMostrarNovidadesV6() {
  if (!d.meta.novidadeV6 || !d.meta.onboardingFeito || !d.meta.avatarCriado) return false;
  setTimeout(() => abrirSheet({
    titulo: 'Versão 6: pronto pro mundo 🚀',
    html: `<div class="novidades">
      <p><b>⚖️ Regras justas:</b> como agora existe ranking com outras pessoas, cada ação tem um XP máximo e cada tipo de atividade tem um limite por dia. Passou do limite, continua valendo para a rotina, o pet e os desafios — só não rende mais XP.</p>
      <p><b>☀️ Resumo de ontem:</b> na primeira abertura do dia, veja como foi o dia anterior e o que fazer hoje.</p>
      <p><b>🎁 Convide e ganhe:</b> quem entra pelo seu convite e cria conta vira seu amigo na hora — e os dois ganham DNA e moedas.</p>
      <p><b>📲 Convite que instala:</b> quem abre o seu link no navegador agora vê o passo a passo para instalar o app — e o campo "Quem te convidou?" no cadastro garante o prêmio para vocês dois.</p>
      <button class="btn primario largo" data-fechar>Bora!</button>
    </div>`,
    aoMontar(corpo, fechar) {
      corpo.querySelector('[data-fechar]').addEventListener('click', fechar);
    },
  }), 900);
  d.meta.novidadeV6 = false;
  d.meta.novidadeV5 = false;
  d.meta.novidadeV4 = false;
  Store.salvar({ silencioso: true });
  return true;
}

/** Quem já usava o app (ou pulou o questionário) cria o personagem uma vez. */
function talvezCriarPersonagem() {
  if (d.meta.onboardingFeito && !d.meta.avatarCriado) setTimeout(() => abrirEditorPersonagem({ primeiraVez: true }), 700);
}

// ---------- Primeira entrada: questionário ----------
function iniciar() {
  irPara('hoje');
  atualizarBadges();
  pronto = true;
  treinos.verificarTreinoPendente();
  const salvos = (d.meta.diasProtegidos || []).length;
  if (salvos) {
    setTimeout(() => toast(`🛡️ Seu escudo salvou sua sequência (${salvos} dia${salvos > 1 ? 's' : ''} sem rotina completa)!`, { duracao: 5000 }), 800);
    d.meta.diasProtegidos = [];
    Store.salvar({ silencioso: true });
  }
  talvezCriarPersonagem();
  if (!social.tratarConviteDoLink() && !talvezMostrarNovidades()) talvezMostrarResumo();
  setTimeout(() => social.talvezVincular(), 1200);
  talvezAvisarPerdaMutacao();
  talvezAvisar3D();
}

/** v6.2: avisa uma única vez que os exercícios agora têm simulação 3D. */
function talvezAvisar3D() {
  try {
    if (localStorage.getItem('dib-novidade-3d')) return;
    localStorage.setItem('dib-novidade-3d', '1');
  } catch (_) {
    return;
  }
  setTimeout(() => {
    if (document.querySelector('.sheet-raiz, .celebracao-raiz, .instalar-raiz, .onb-raiz')) return;
    toast('Novo: veja cada exercício do seu treino em 3D 🧊', { acao: { rotulo: 'Ver', fn: () => irPara('treinos', { sub: 'treino' }) }, duracao: 7000 });
  }, 3200);
}
if (!d.meta.onboardingFeito) {
  irPara('hoje');
  abrirOnboarding();
  document.addEventListener('dib-onboarding-fim', () => {
    d.meta.novidadeV4 = false;
    d.meta.novidadeV5 = false;
    d.meta.novidadeV6 = false;
    d.meta.resumoVisto = hojeKey();
    pronto = true;
    irPara('hoje');
    atualizarBadges();
    talvezCriarPersonagem();
    setTimeout(() => social.tratarConviteDoLink(), 1500);
  }, { once: true });
  pronto = true;
} else {
  iniciar();
}

// ---------- 4. Botão "+" (adicionar rápido) ----------
document.getElementById('fab').addEventListener('click', () => {
  // na aba Tarefas o "+" já cria o que está aberto (rotina ou pendência)
  if (abaAtual() === 'tarefas') {
    if (tarefas.subAtual() === 'pendencias') pendencias.abrirFormPendencia();
    else rotina.abrirFormItem();
    return;
  }
  // na Dieta o "+" cria uma refeição
  if (abaAtual() === 'treinos' && abaTreinos.subAtual() === 'dieta') {
    dieta.abrirFormRefeicao();
    return;
  }
  abrirSheet({
    titulo: 'Adicionar',
    html: `<div class="acoes-rapidas">
      <button class="acao-rapida card" data-rapido="pendencia"><span>📌</span><b>Pendência</b><small>Algo para resolver</small></button>
      <button class="acao-rapida card" data-rapido="rotina"><span>🔁</span><b>Item de rotina</b><small>Hábito diário</small></button>
      <button class="acao-rapida card" data-rapido="nota"><span>🗒️</span><b>Nota</b><small>Ideia rápida</small></button>
      <button class="acao-rapida card" data-rapido="check"><span>🎯</span><b>Desafio diário</b><small>Check com sequência 🔥</small></button>
      <button class="acao-rapida card" data-rapido="refeicao"><span>🥗</span><b>Refeição</b><small>Para a sua dieta</small></button>
      <button class="acao-rapida card" data-rapido="ficha"><span>🏋️</span><b>Ficha de treino</b><small>Exercícios A/B/C</small></button>
    </div>`,
    aoMontar(corpo, fechar) {
      corpo.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rapido]');
        if (!b) return;
        fechar();
        const tipo = b.dataset.rapido;
        setTimeout(() => {
          if (tipo === 'pendencia') pendencias.abrirFormPendencia();
          if (tipo === 'rotina') rotina.abrirFormItem();
          if (tipo === 'nota') abrirNotas({ nova: true });
          if (tipo === 'check') painel.abrirFormCheck();
          if (tipo === 'refeicao') dieta.abrirFormRefeicao();
          if (tipo === 'ficha') treinos.abrirFormFicha();
        }, 200);
      });
    },
  });
});

// ---------- 5. Virada do dia (meia-noite) ----------
let diaAtual = hojeKey();
function verificarDia() {
  atualizarBadges(); // o aviso de refeição muda com o relógio
  if (abaAtual() === 'treinos' && abaTreinos.subAtual() === 'dieta') renderizarAtual(); // "em 20 min", "hora de comer"...
  // fome e sede do pet (a cada minuto ou ao voltar ao app)
  if (atualizarPet()) {
    Store.salvar({ silencioso: true });
    atualizarBadges();
    if (['hoje', 'pet'].includes(abaAtual())) renderizarAtual();
    talvezAvisarPerdaMutacao();
  }
  if (hojeKey() === diaAtual) return;
  diaAtual = hojeKey();
  fecharDias();
  Store.salvar(); // redesenha tudo
  if (!talvezMostrarResumo(300)) toast('Novo dia! Os checks diários foram reiniciados ☀️');
}
setInterval(verificarDia, 60000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    verificarDia();
    renderizarAtual(); // atualiza horários e cronômetros ao voltar
  }
});

// ---------- 6. Service worker (offline + atualização) ----------
if ('serviceWorker' in navigator) {
  const tinhaControle = !!navigator.serviceWorker.controller;
  let atualizacaoPedida = false;
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      const avisar = (worker) => {
        toast('Nova versão disponível!', {
          acao: { rotulo: 'Atualizar', fn: () => {
            atualizacaoPedida = true;
            worker.postMessage('pular-espera');
          } },
          duracao: 0,
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w);
        });
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
      // Pergunta a versão ao service worker (a versão fica só no sw.js)
      const ativo = (await navigator.serviceWorker.ready).active;
      if (ativo) {
        const canal = new MessageChannel();
        canal.port1.onmessage = (ev) => ev.data && ev.data.versao && perfil.definirVersao(ev.data.versao);
        ativo.postMessage('versao', [canal.port2]);
      }
    } catch (e) {
      console.warn('Service worker não registrado:', e);
    }
  });
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Na 1ª instalação não recarrega; numa atualização, sim.
    if ((!tinhaControle && !atualizacaoPedida) || recarregando) return;
    recarregando = true;
    location.reload();
  });
}
