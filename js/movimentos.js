// =============================================================
// movimentos.js — CATÁLOGO dos movimentos 3D (dados puros).
//
// Cada movimento diz só o essencial e o motor (sim3d.js) faz o resto:
//   base / kf   poses-chave. Coordenadas em metros; o boneco olha
//               para +Z, Y é para cima e +X é o lado ESQUERDO dele.
//     pel  posição do centro da pelve       pr  giro da pelve (graus)
//     esp  dobra da coluna (+x = para frente) cab giro da cabeça
//     omb  [sobe, avança] das escápulas
//     m    alvo da MÃO (pegada). mE/mD separados, ou m = espelhado
//     mRef espaço da mão: 'w' mundo · 'peito' · 'pelve' ·
//          'arco'/'arcoW' = [azimute, elevação, alcance] a partir do
//          ombro (elevação 0 = braço pendurado, 180 = acima da cabeça)
//     c    dica do cotovelo (para onde ele aponta)
//     p    alvo do TORNOZELO   j  dica do joelho   dp direção do pé
//   seq  trechos [de, para, segundos, rótulo, esforço 0..1, salto]
//   musc músculos (1 = principal, < 1 = secundário)
//   props equipamentos; cam câmera inicial
//   passos / evite / resp: o "como fazer" mostrado embaixo do 3D
// =============================================================

/** Ida e volta clássica com pausas. */
const ida = (f1, d1, e1, f2, d2, e2, { h1 = 'Pausa', t1 = 0.25, eh1, h2 = '', t2 = 0.45 } = {}) => [
  [0, 1, d1, f1, e1],
  [1, 1, t1, h1, eh1 ?? Math.max(e1, e2) * 0.85],
  [1, 0, d2, f2, e2],
  [0, 0, t2, h2, 0.25],
];

// pés e corpo
const PE_RETO = [0.12, 0, 1];
const PE_ABERTO = [0.3, 0, 1];
const PE_PONTA = [0.05, -0.96, 0.27]; // apoiado na ponta (flexão, prancha)

// posição de prancha alta (flexão, escalador, burpee)
const PRANCHA_ALTA = {
  pel: [0, 0.46, -0.07],
  pr: [72, 0, 0],
  esp: [0, 0, 0],
  cab: [-12, 0, 0],
  m: [0.27, 0.05, 0.4],
  c: [0.6, 0.35, -1],
  p: [0.09, 0.165, -0.95],
  j: [0, -1, 0],
  dp: PE_PONTA,
};

// deitado no banco reto (supino, tríceps testa)
const NO_BANCO = {
  pel: [0, 0.59, 0.2],
  pr: [-90, 0, 0],
  esp: [-6, 0, 0],
  omb: [0, -0.02],
  p: [0.26, 0.08, 0.62],
  j: [0.3, 1, 0.2],
  dp: [0.2, 0, 1],
};

// sentado em banco (pés no chão)
const SENTADO = {
  pel: [0, 0.6, -0.07],
  pr: [-6, 0, 0],
  p: [0.2, 0.08, 0.42],
  j: [0.25, 0.5, 1],
  dp: [0.18, 0, 1],
};

// deitado de barriga para cima no chão
const NO_CHAO = { pel: [0, 0.14, 0.12], pr: [-90, 0, 0] };

export const MOVIMENTOS = {
  // ================= PEITO =================
  supino_reto: {
    nome: 'Supino reto',
    grupo: 'Peito',
    equip: 'Barra e banco',
    musc: { peito: 1, triceps: 0.55, ombros: 0.55 },
    props: [{ t: 'banco', p: [0, 0, -0.15], comp: 1.25, alt: 0.42 }, { t: 'rack', p: [0, 0, -0.62], alt: 1.2, gancho: 1.08 }, { t: 'barra', comp: 1.9 }],
    cam: { alvo: [0, 0.72, -0.05], dist: 3.3, az: 55, el: 18 },
    base: { ...NO_BANCO, c: [1, -1.2, 0.35] },
    kf: [{ m: [0.4, 1.13, -0.27] }, { m: [0.4, 0.745, -0.19] }],
    seq: ida('Desce', 2, 0.5, 'Sobe', 1.2, 1, { h2: 'Respire', t2: 0.5 }),
    passos: [
      'Deite com os olhos embaixo da barra, pés firmes no chão e glúteos no banco.',
      'Pegue a barra um pouco mais aberta que os ombros e junte as escápulas (peito "estufado").',
      'Desça controlando até a barra encostar na parte de baixo do peito, cotovelos a uns 45° do corpo.',
      'Empurre para cima até estender os braços, sem travar os cotovelos com força.',
    ],
    evite: ['Quicar a barra no peito', 'Abrir os cotovelos a 90° (sobrecarrega o ombro)', 'Tirar o quadril do banco'],
    resp: 'Puxe o ar na descida e solte ao empurrar.',
  },

  supino_halteres: {
    nome: 'Supino reto com halteres',
    grupo: 'Peito',
    equip: 'Halteres e banco',
    musc: { peito: 1, triceps: 0.5, ombros: 0.55 },
    props: [{ t: 'banco', p: [0, 0, -0.15], comp: 1.25, alt: 0.42 }, { t: 'halteres', eixo: 'x' }],
    cam: { alvo: [0, 0.72, -0.05], dist: 3.3, az: 55, el: 18 },
    base: { ...NO_BANCO, c: [1, -1, 0.3] },
    kf: [{ m: [0.15, 1.15, -0.27] }, { m: [0.37, 0.78, -0.2] }],
    seq: ida('Desce', 2, 0.5, 'Sobe', 1.2, 1),
    passos: [
      'Sente com os halteres nas coxas e deite levando-os junto ao peito.',
      'Comece com os braços estendidos acima do peito, palmas para a frente.',
      'Desça abrindo os cotovelos até os halteres ficarem na linha do peito.',
      'Empurre para cima aproximando os halteres no alto.',
    ],
    evite: ['Descer rápido demais', 'Bater um halter no outro no topo', 'Arquear demais a lombar'],
    resp: 'Inspire descendo, expire subindo.',
  },

  supino_inclinado: {
    nome: 'Supino inclinado com halteres',
    grupo: 'Peito',
    equip: 'Halteres e banco inclinado',
    musc: { peito: 1, ombros: 0.7, triceps: 0.5 },
    props: [{ t: 'banco', p: [0, 0, -0.45], comp: 1.3, alt: 0.42, enc: 35, assento: 0.45, compEnc: 0.88 }, { t: 'halteres', eixo: 'x' }],
    cam: { alvo: [0, 0.95, -0.1], dist: 3.4, az: 60, el: 16 },
    base: { pel: [0, 0.61, -0.2], pr: [-55, 0, 0], omb: [0, -0.02], p: [0.24, 0.08, 0.36], j: [0.3, 0.6, 1], dp: [0.2, 0, 1], c: [1, -0.9, 0.4] },
    kf: [{ m: [0.14, 1.45, -0.5] }, { m: [0.37, 0.98, -0.42] }],
    seq: ida('Desce', 2, 0.5, 'Sobe', 1.2, 1),
    passos: [
      'Ajuste o banco entre 30° e 45° e apoie bem as costas e a cabeça.',
      'Comece com os halteres acima da parte de cima do peito.',
      'Desça até os halteres ficarem ao lado do peito, cotovelos um pouco abaixo do banco.',
      'Suba empurrando na direção do teto, aproximando os halteres no alto.',
    ],
    evite: ['Inclinar o banco demais (vira exercício de ombro)', 'Tirar as costas do encosto', 'Descer sem controle'],
    resp: 'Inspire descendo, expire subindo.',
  },

  crucifixo: {
    nome: 'Crucifixo na máquina (voador)',
    grupo: 'Peito',
    equip: 'Máquina voador',
    musc: { peito: 1, ombros: 0.35 },
    props: [{ t: 'voador' }],
    cam: { alvo: [0, 1.0, 0.1], dist: 3.5, az: 28, el: 20 },
    base: { ...SENTADO, pel: [0, 0.65, -0.02], pr: [-3, 0, 0], p: [0.17, 0.08, 0.45] },
    kf: [
      { m: [0.74, 1.13, 0.03], c: [0, -0.45, -1] },
      { m: [0.07, 1.1, 0.5], c: [1, -0.45, -0.1] },
    ],
    seq: ida('Fecha', 1.2, 1, 'Abre', 1.8, 0.5, { h1: 'Contraia', t1: 0.4 }),
    passos: [
      'Sente com as costas apoiadas e as pegadas na altura dos ombros.',
      'Mantenha os cotovelos levemente dobrados (sem mudar o ângulo).',
      'Feche os braços à frente do peito como num abraço e aperte o peito por 1 segundo.',
      'Volte devagar até sentir o peito alongar, sem passar da linha dos ombros.',
    ],
    evite: ['Abrir demais para trás', 'Tirar as costas do encosto', 'Usar o embalo'],
    resp: 'Expire fechando, inspire abrindo.',
  },

  flexao: {
    nome: 'Flexão de braço',
    grupo: 'Peito',
    equip: 'Peso do corpo',
    musc: { peito: 1, triceps: 0.6, ombros: 0.5, abdomen: 0.35 },
    props: [{ t: 'colchonete', z: -0.25 }],
    cam: { alvo: [0, 0.35, -0.2], dist: 3.4, az: 62, el: 16 },
    base: PRANCHA_ALTA,
    kf: [{}, { pel: [0, 0.215, -0.02], pr: [86, 0, 0] }],
    seq: ida('Desce', 1.4, 0.5, 'Sobe', 1, 1, { t1: 0.2, t2: 0.35 }),
    passos: [
      'Mãos no chão um pouco mais abertas que os ombros, corpo reto da cabeça aos pés.',
      'Contraia o abdômen e o glúteo para o quadril não cair.',
      'Desça dobrando os cotovelos (a uns 45° do corpo) até o peito quase tocar o chão.',
      'Empurre o chão para subir mantendo o corpo em linha.',
    ],
    evite: ['Quadril caído ou empinado', 'Cotovelos muito abertos', 'Fazer só meia descida'],
    resp: 'Inspire descendo, expire subindo.',
  },

  // ================= COSTAS =================
  puxada: {
    nome: 'Puxada frontal',
    grupo: 'Costas',
    equip: 'Polia alta',
    musc: { costas: 1, biceps: 0.6, trapezio: 0.4, ombros: 0.3 },
    props: [{ t: 'assentoPuxada', apoio: true }, { t: 'polia', topo: [0, 2.2, 0.0], pega: 'barra', comp: 1.15, atras: 0.55 }],
    cam: { alvo: [0, 1.2, 0], dist: 3.8, az: 150, el: 12, capaAz: 140 },
    base: { pel: [0, 0.65, -0.02], pr: [-12, 0, 0], cab: [-8, 0, 0], p: [0.14, 0.08, 0.46], j: [0.2, 0.4, 1], dp: [0.15, 0, 1] },
    kf: [
      { m: [0.42, 1.67, -0.02], c: [0.6, -1, -0.3], omb: [0.03, 0.01] },
      { m: [0.42, 1.22, 0.07], c: [0.6, -1, -0.7], omb: [-0.015, -0.02] },
    ],
    seq: ida('Puxa', 1.1, 1, 'Volta', 1.8, 0.5, { h1: 'Contraia', t1: 0.35 }),
    passos: [
      'Sente com as coxas presas no apoio e pegue a barra bem aberta.',
      'Incline o tronco um pouco para trás e estufe o peito.',
      'Puxe a barra até a parte de cima do peito levando os cotovelos para baixo e para trás.',
      'Suba a barra devagar até os braços esticarem, sentindo as costas alongarem.',
    ],
    evite: ['Puxar atrás da nuca', 'Jogar o corpo para trás para ajudar', 'Subir a barra rápido demais'],
    resp: 'Expire puxando, inspire voltando.',
  },

  barra_fixa: {
    nome: 'Barra fixa',
    grupo: 'Costas',
    equip: 'Barra',
    musc: { costas: 1, biceps: 0.7, antebraco: 0.5, trapezio: 0.3, abdomen: 0.2 },
    props: [{ t: 'barraFixa', y: 2.3 }],
    cam: { alvo: [0, 1.55, 0], dist: 4.4, az: 150, el: 8, capaAz: 140 },
    base: { m: [0.4, 2.3, 0.0], c: [1, -1, 0.4], pRef: 'pelve', p: [0.07, -0.86, -0.16], j: [0.1, 0, 1], dpLivre: true },
    kf: [
      { pel: [0, 1.2, -0.04], pr: [-4, 0, 0], omb: [0.04, 0] },
      { pel: [0, 1.6, -0.12], pr: [-14, 0, 0], omb: [-0.02, -0.02], cab: [-22, 0, 0] },
    ],
    seq: ida('Sobe', 1.2, 1, 'Desce', 1.8, 0.55, { h1: 'Contraia', t1: 0.3 }),
    passos: [
      'Segure a barra com as palmas para a frente, um pouco mais aberto que os ombros.',
      'Comece pendurado, braços esticados, e "trave" as escápulas para baixo.',
      'Puxe o corpo até o queixo passar da barra, levando o peito em direção a ela.',
      'Desça devagar até esticar os braços de novo.',
    ],
    evite: ['Balançar as pernas (kipping)', 'Fazer meia repetição', 'Soltar o corpo de uma vez na descida'],
    resp: 'Expire subindo, inspire descendo.',
  },

  remada_baixa: {
    nome: 'Remada baixa',
    grupo: 'Costas',
    equip: 'Polia baixa (triângulo)',
    musc: { costas: 1, biceps: 0.5, trapezio: 0.5, ombros: 0.3, lombar: 0.2 },
    props: [{ t: 'banco', p: [0, 0, -0.15], comp: 1.2, alt: 0.36 }, { t: 'apoioPes', p: [0, 0, 0.92] }, { t: 'polia', topo: [0, 0.42, 1.08], pega: 'triangulo', atras: 0.1 }],
    cam: { alvo: [0, 0.75, 0.35], dist: 3.5, az: 75, el: 18 },
    base: { pel: [0, 0.54, 0.05], p: [0.14, 0.3, 0.82], j: [0.2, 1, 0.2], dp: [0.12, 0.94, -0.34] },
    kf: [
      { pr: [12, 0, 0], m: [0.06, 0.78, 0.66], c: [0.4, -1, -0.2], omb: [0, 0.03] },
      { pr: [-6, 0, 0], m: [0.06, 0.8, 0.22], c: [0.35, -0.2, -1], omb: [-0.005, -0.03] },
    ],
    seq: ida('Puxa', 1.1, 1, 'Volta', 1.7, 0.5, { h1: 'Contraia', t1: 0.4 }),
    passos: [
      'Sente com os pés no apoio e os joelhos levemente dobrados.',
      'Segure o triângulo com o tronco reto e os braços esticados.',
      'Puxe até o abdômen levando os cotovelos para trás, rente ao corpo, e junte as escápulas.',
      'Volte devagar esticando os braços, sem curvar as costas.',
    ],
    evite: ['Balançar o tronco para frente e para trás', 'Curvar a coluna', 'Subir os ombros'],
    resp: 'Expire puxando, inspire voltando.',
  },

  remada_curvada: {
    nome: 'Remada curvada',
    grupo: 'Costas',
    equip: 'Barra',
    musc: { costas: 1, biceps: 0.5, trapezio: 0.55, lombar: 0.45, posterior: 0.3, ombros: 0.3 },
    props: [{ t: 'barra', comp: 1.7 }],
    cam: { alvo: [0, 0.9, 0.05], dist: 3.4, az: 70, el: 14 },
    base: { pel: [0, 0.9, -0.13], pr: [45, 0, 0], esp: [4, 0, 0], cab: [-25, 0, 0], p: [0.13, 0.08, 0.0], j: [0.2, 0, 1], dp: PE_RETO },
    kf: [
      { m: [0.24, 0.66, 0.24], c: [0.3, 0, -1] },
      { m: [0.24, 0.97, 0.11], c: [0.3, 0.7, -1] },
    ],
    seq: ida('Puxa', 1, 1, 'Desce', 1.6, 0.5, { h1: 'Contraia', t1: 0.35 }),
    passos: [
      'Pés na largura do quadril, joelhos levemente dobrados.',
      'Incline o tronco à frente (uns 45°) com a coluna reta e o peito aberto.',
      'Puxe a barra até a parte de baixo do abdômen levando os cotovelos para trás.',
      'Desça a barra devagar até esticar os braços, sem mudar a posição do tronco.',
    ],
    evite: ['Arredondar as costas', 'Levantar o tronco a cada repetição', 'Puxar só com os braços'],
    resp: 'Expire puxando, inspire descendo.',
  },

  terra: {
    nome: 'Levantamento terra',
    grupo: 'Costas',
    equip: 'Barra',
    musc: { posterior: 1, gluteos: 1, lombar: 0.8, quadriceps: 0.5, trapezio: 0.5, antebraco: 0.4, costas: 0.35 },
    props: [{ t: 'barra', comp: 1.9, anilha: 0.225 }],
    cam: { alvo: [0, 0.75, 0], dist: 3.6, az: 70, el: 12 },
    base: { p: [0.14, 0.08, 0.0], dp: [0.15, 0, 1], j: [0.3, 0, 1], c: [0.25, 0, -1], cab: [-25, 0, 0] },
    kf: [
      { pel: [0, 0.585, -0.31], pr: [57, 0, 0], esp: [3, 0, 0], m: [0.24, 0.225, 0.1] },
      { pel: [0, 0.975, 0.0], pr: [-2, 0, 0], esp: [-2, 0, 0], cab: [0, 0, 0], m: [0.24, 0.9, 0.1] },
    ],
    seq: [[0, 1, 1.4, 'Sobe', 1], [1, 1, 0.4, 'Trava', 0.9], [1, 0, 1.6, 'Desce', 0.55], [0, 0, 0.5, 'Prepara', 0.4]],
    capa: 0,
    passos: [
      'Pés na largura do quadril, com a barra sobre o meio dos pés.',
      'Dobre o quadril e os joelhos, pegue a barra e deixe as costas retas e o peito aberto.',
      'Empurre o chão com os pés e suba a barra rente às pernas, estendendo quadril e joelhos juntos.',
      'Desça empurrando o quadril para trás, com a barra sempre perto do corpo.',
    ],
    evite: ['Arredondar a lombar (o erro mais perigoso)', 'Afastar a barra do corpo', 'Jogar o tronco para trás no topo'],
    resp: 'Encha o peito de ar antes de subir e solte no topo.',
  },

  stiff: {
    nome: 'Stiff',
    grupo: 'Pernas',
    equip: 'Barra',
    musc: { posterior: 1, gluteos: 0.8, lombar: 0.6 },
    props: [{ t: 'barra', comp: 1.9 }],
    cam: { alvo: [0, 0.8, 0], dist: 3.6, az: 70, el: 12 },
    base: { p: [0.14, 0.08, 0.0], dp: [0.15, 0, 1], j: [0.25, 0, 1], c: [0.25, 0, -1] },
    kf: [
      { pel: [0, 0.975, 0.0], pr: [-2, 0, 0], m: [0.22, 0.9, 0.1] },
      { pel: [0, 0.88, -0.36], pr: [72, 0, 0], esp: [4, 0, 0], cab: [-30, 0, 0], m: [0.22, 0.44, 0.1] },
    ],
    seq: ida('Desce', 1.8, 0.6, 'Sobe', 1.2, 1, { h1: 'Alonga', t1: 0.3 }),
    passos: [
      'Em pé, barra na frente das coxas, joelhos levemente dobrados (e assim ficam).',
      'Empurre o quadril para trás e desça a barra rente às pernas, coluna reta.',
      'Desça até sentir a parte de trás da coxa esticar (mais ou menos no meio da canela).',
      'Volte contraindo o glúteo e empurrando o quadril para a frente.',
    ],
    evite: ['Curvar as costas para descer mais', 'Dobrar os joelhos como num agachamento', 'Afastar a barra das pernas'],
    resp: 'Inspire descendo, expire subindo.',
  },

  remada_mochila: {
    nome: 'Remada com mochila',
    grupo: 'Costas',
    equip: 'Mochila com peso',
    musc: { costas: 1, biceps: 0.5, trapezio: 0.5, lombar: 0.4 },
    props: [{ t: 'mochila' }],
    cam: { alvo: [0, 0.9, 0.05], dist: 3.4, az: 70, el: 14 },
    base: { pel: [0, 0.9, -0.13], pr: [45, 0, 0], esp: [4, 0, 0], cab: [-25, 0, 0], p: [0.13, 0.08, 0.0], j: [0.2, 0, 1], dp: PE_RETO },
    kf: [
      { m: [0.12, 0.68, 0.25], c: [0.5, 0, -1] },
      { m: [0.12, 0.97, 0.12], c: [0.5, 0.7, -1] },
    ],
    seq: ida('Puxa', 1, 1, 'Desce', 1.6, 0.5, { h1: 'Contraia', t1: 0.35 }),
    passos: [
      'Coloque peso na mochila (livros, garrafas) e segure pelas alças.',
      'Incline o tronco à frente com as costas retas e os joelhos levemente dobrados.',
      'Puxe a mochila até a barriga levando os cotovelos para trás.',
      'Desça devagar até esticar os braços.',
    ],
    evite: ['Curvar as costas', 'Dar trancos', 'Subir os ombros até a orelha'],
    resp: 'Expire puxando, inspire descendo.',
  },

  superman: {
    nome: 'Superman',
    grupo: 'Costas',
    equip: 'Peso do corpo',
    musc: { lombar: 1, gluteos: 0.6, costas: 0.45, posterior: 0.45, ombros: 0.3 },
    props: [{ t: 'colchonete', z: 0.05 }],
    cam: { alvo: [0, 0.25, 0.05], dist: 3.4, az: 72, el: 18 },
    base: { pel: [0, 0.13, -0.05], pr: [90, 0, 0], j: [0, -1, 0], dp: [0.05, -0.25, -0.97], c: [0.5, -1, 0] },
    kf: [
      { m: [0.2, 0.05, 1.02], p: [0.1, 0.075, -0.92] },
      { esp: [-22, 0, 0], cab: [-12, 0, 0], m: [0.22, 0.42, 0.95], p: [0.1, 0.3, -0.88] },
    ],
    seq: ida('Sobe', 1, 1, 'Desce', 1.3, 0.4, { h1: 'Segure', t1: 0.8, eh1: 0.95 }),
    passos: [
      'Deite de barriga para baixo com os braços esticados à frente.',
      'Contraia glúteos e lombar e tire braços, peito e pernas do chão ao mesmo tempo.',
      'Segure 1 a 2 segundos olhando para o chão (pescoço neutro).',
      'Desça devagar e repita.',
    ],
    evite: ['Jogar a cabeça para trás', 'Dar trancos para subir', 'Prender a respiração'],
    resp: 'Expire subindo, inspire descendo.',
  },

  // ================= PERNAS =================
  agachamento: {
    nome: 'Agachamento livre',
    grupo: 'Pernas',
    equip: 'Barra',
    musc: { quadriceps: 1, gluteos: 1, posterior: 0.5, lombar: 0.45, abdomen: 0.3 },
    props: [{ t: 'barra', comp: 1.9 }],
    cam: { alvo: [0, 0.85, 0], dist: 3.7, az: 50, el: 12 },
    base: { mRef: 'peito', m: [0.4, 0.235, -0.085], c: [0.5, -1, -0.5], p: [0.17, 0.08, 0.0], dp: PE_ABERTO, j: [0.35, 0, 1] },
    kf: [
      { pel: [0, 0.975, 0], pr: [3, 0, 0] },
      { pel: [0, 0.52, -0.2], pr: [38, 0, 0], esp: [6, 0, 0], cab: [-30, 0, 0] },
    ],
    seq: ida('Desce', 2, 0.55, 'Sobe', 1.3, 1, { h2: 'Respire', t2: 0.55 }),
    passos: [
      'Barra apoiada no alto das costas (trapézio), pés na largura dos ombros e pontas um pouco para fora.',
      'Encha o peito de ar, contraia o abdômen e comece levando o quadril para trás.',
      'Desça até as coxas ficarem pelo menos paralelas ao chão, joelhos na direção dos pés.',
      'Suba empurrando o chão, com o peito aberto e os calcanhares no chão.',
    ],
    evite: ['Joelhos para dentro', 'Tirar os calcanhares do chão', 'Arredondar as costas no fundo'],
    resp: 'Puxe o ar antes de descer e solte ao terminar de subir.',
  },

  agachamento_corpo: {
    nome: 'Agachamento com peso do corpo',
    grupo: 'Pernas',
    equip: 'Peso do corpo',
    musc: { quadriceps: 1, gluteos: 1, posterior: 0.4, abdomen: 0.3 },
    props: [],
    cam: { alvo: [0, 0.85, 0], dist: 3.7, az: 50, el: 12 },
    base: { mRef: 'arcoW', m: [8, 86, 0.6], c: [0.6, -1, 0], p: [0.16, 0.08, 0.0], dp: PE_ABERTO, j: [0.35, 0, 1] },
    kf: [
      { pel: [0, 0.975, 0], m: [8, 25, 0.6] },
      { pel: [0, 0.5, -0.22], pr: [35, 0, 0], esp: [5, 0, 0], cab: [-25, 0, 0] },
    ],
    seq: ida('Desce', 1.6, 0.55, 'Sobe', 1, 1),
    passos: [
      'Pés na largura dos ombros, pontas levemente para fora.',
      'Leve o quadril para trás e para baixo, como quem vai sentar numa cadeira.',
      'Estique os braços à frente para equilibrar e desça até as coxas ficarem paralelas ao chão.',
      'Suba empurrando o chão pelos calcanhares.',
    ],
    evite: ['Joelhos para dentro', 'Calcanhar saindo do chão', 'Tronco caindo para a frente'],
    resp: 'Inspire descendo, expire subindo.',
  },

  afundo: {
    nome: 'Afundo',
    grupo: 'Pernas',
    equip: 'Peso do corpo',
    musc: { quadriceps: 1, gluteos: 1, posterior: 0.4, panturrilha: 0.2 },
    props: [],
    cam: { alvo: [0, 0.75, 0], dist: 3.6, az: 78, el: 10 },
    base: {
      mRef: 'pelve', m: [0.2, 0.05, 0.01], c: [1, 0, -0.6],
      pE: [0.11, 0.08, 0.42], pD: [-0.11, 0.14, -0.45], jE: [0.1, 0, 1], jD: [-0.1, -0.7, 0.7], dpE: [0.08, 0, 1], dpD: [0, -0.6, 0.8],
    },
    kf: [
      { pel: [0, 0.87, -0.02], pr: [2, 0, 0] },
      { pel: [0, 0.52, -0.03], pr: [4, 0, 0] },
    ],
    seq: ida('Desce', 1.6, 0.55, 'Sobe', 1.1, 1, { t1: 0.2 }),
    passos: [
      'Dê um passo largo à frente, mãos na cintura, tronco reto.',
      'Desça o corpo na vertical até os dois joelhos formarem uns 90°.',
      'O joelho de trás quase encosta no chão; o da frente fica em cima do pé.',
      'Suba empurrando com o calcanhar da frente. Depois troque de perna.',
    ],
    evite: ['Joelho da frente passando muito da ponta do pé', 'Tronco inclinado para a frente', 'Joelho entrando para dentro'],
    resp: 'Inspire descendo, expire subindo.',
  },

  leg_press: {
    nome: 'Leg press 45°',
    grupo: 'Pernas',
    equip: 'Máquina leg press',
    musc: { quadriceps: 1, gluteos: 0.8, posterior: 0.4 },
    props: [{ t: 'legpress' }],
    cam: { alvo: [0, 0.8, 0.15], dist: 3.8, az: 78, el: 15 },
    base: { pel: [0, 0.6, -0.1], pr: [-50, 0, 0], cab: [12, 0, 0], m: [0.3, 0.5, -0.02], c: [1, -0.5, 0], j: [0.3, 1, -0.2], dp: [0.15, 0.7, -0.7] },
    kf: [{ p: [0.14, 1.02, 0.56] }, { p: [0.14, 0.765, 0.305] }],
    seq: ida('Desce', 1.8, 0.5, 'Empurra', 1.2, 1, { t1: 0.2 }),
    passos: [
      'Sente com as costas e o quadril bem encostados e os pés no meio da plataforma.',
      'Destrave e desça a plataforma dobrando os joelhos na direção do peito.',
      'Desça até uns 90° nos joelhos sem o quadril sair do banco.',
      'Empurre com os pés inteiros até quase esticar as pernas.',
    ],
    evite: ['Travar os joelhos no final', 'Tirar o quadril do banco no fundo', 'Joelhos para dentro'],
    resp: 'Inspire descendo, expire empurrando.',
  },

  extensora: {
    nome: 'Cadeira extensora',
    grupo: 'Pernas',
    equip: 'Máquina',
    musc: { quadriceps: 1 },
    props: [{ t: 'extensora' }],
    cam: { alvo: [0, 0.7, 0.3], dist: 3.3, az: 75, el: 15 },
    base: { pel: [0, 0.7, 0.04], pr: [-8, 0, 0], m: [0.29, 0.6, 0.1], c: [1, -0.4, 0], j: [0, 0.6, 1], dpLivre: true },
    kf: [{ p: [0.11, 0.25, 0.56] }, { p: [0.11, 0.64, 0.89] }],
    seq: ida('Estende', 1, 1, 'Volta', 1.6, 0.5, { h1: 'Contraia', t1: 0.45 }),
    passos: [
      'Sente bem encostado, com o joelho alinhado ao eixo da máquina.',
      'Apoie o rolo na frente da canela, logo acima do tornozelo, e segure as alças.',
      'Estique as pernas até quase travar e aperte a coxa por 1 segundo.',
      'Volte devagar, sem deixar o peso bater.',
    ],
    evite: ['Tirar o quadril do banco', 'Dar trancos', 'Descer rápido demais'],
    resp: 'Expire estendendo, inspire voltando.',
  },

  flexora: {
    nome: 'Mesa flexora',
    grupo: 'Pernas',
    equip: 'Máquina',
    musc: { posterior: 1, panturrilha: 0.4, gluteos: 0.3 },
    props: [{ t: 'flexora' }],
    cam: { alvo: [0, 0.85, 0.1], dist: 3.5, az: 95, el: 18 },
    base: { pel: [0, 0.79, 0.16], pr: [90, 0, 0], cab: [-25, 0, 0], m: [0.25, 0.66, 0.92], c: [0.6, -1, 0], j: [0, -1, 0], dpLivre: true },
    kf: [{ p: [0.1, 0.78, -0.73] }, { p: [0.1, 1.18, -0.25] }],
    seq: ida('Flexiona', 1, 1, 'Volta', 1.6, 0.5, { h1: 'Contraia', t1: 0.35 }),
    passos: [
      'Deite de bruços com os joelhos logo depois da borda do banco.',
      'Encaixe o rolo atrás dos tornozelos e segure as pegadas.',
      'Dobre os joelhos trazendo os calcanhares em direção ao glúteo.',
      'Volte devagar até quase esticar as pernas.',
    ],
    evite: ['Levantar o quadril do banco', 'Usar o embalo', 'Esticar de uma vez'],
    resp: 'Expire flexionando, inspire voltando.',
  },

  panturrilha: {
    nome: 'Panturrilha em pé',
    grupo: 'Panturrilha',
    equip: 'Degrau e halteres',
    musc: { panturrilha: 1 },
    props: [{ t: 'degrau' }, { t: 'halteres', eixo: 'z' }],
    cam: { alvo: [0, 0.75, -0.2], dist: 3.6, az: 70, el: 8 },
    base: { mRef: 'pelve', m: [0.22, -0.11, 0.03], c: [0.3, -0.2, -1], j: [0.12, 0, 1] },
    kf: [
      { pel: [0, 1.05, -0.3], p: [0.11, 0.139, -0.305], dp: [0.04, 0.259, 0.966] },
      { pel: [0, 1.148, -0.205], p: [0.11, 0.236, -0.224], dp: [0.04, -0.574, 0.819] },
    ],
    seq: [[0, 1, 0.9, 'Sobe', 1], [1, 1, 0.45, 'Contraia', 0.95], [1, 0, 1.4, 'Desce', 0.5], [0, 0, 0.35, 'Alonga', 0.35]],
    passos: [
      'Fique com a ponta dos pés na beirada de um degrau e os calcanhares para fora.',
      'Desça os calcanhares até sentir a panturrilha alongar.',
      'Suba o máximo que conseguir na ponta dos pés e segure 1 segundo lá em cima.',
      'Desça devagar e repita, com os joelhos esticados (sem travar).',
    ],
    evite: ['Fazer rápido e sem amplitude', 'Dobrar os joelhos para ajudar', 'Quicar no fundo'],
    resp: 'Expire subindo, inspire descendo.',
  },

  // ================= OMBROS =================
  desenvolvimento: {
    nome: 'Desenvolvimento com halteres',
    grupo: 'Ombros',
    equip: 'Halteres e banco',
    musc: { ombros: 1, triceps: 0.6, trapezio: 0.3 },
    props: [{ t: 'banco', p: [0, 0, -0.28], comp: 1.1, alt: 0.42, enc: 82, assento: 0.45, compEnc: 0.8 }, { t: 'halteres', eixo: 'x' }],
    cam: { alvo: [0, 1.05, 0], dist: 3.6, az: 25, el: 12 },
    base: { ...SENTADO, c: [1, -1, 0.15] },
    kf: [{ m: [0.4, 1.15, -0.06] }, { m: [0.15, 1.69, -0.08] }],
    seq: ida('Sobe', 1, 1, 'Desce', 1.6, 0.5),
    passos: [
      'Sente com as costas apoiadas e os halteres na altura das orelhas, palmas para a frente.',
      'Cotovelos um pouco à frente do corpo, abaixo dos halteres.',
      'Empurre para cima até quase esticar os braços, aproximando os halteres.',
      'Desça controlando até a altura das orelhas.',
    ],
    evite: ['Arquear a lombar para empurrar', 'Descer demais (abaixo do queixo)', 'Bater os halteres no alto'],
    resp: 'Expire subindo, inspire descendo.',
  },

  pike: {
    nome: 'Flexão pike (ombros)',
    grupo: 'Ombros',
    equip: 'Peso do corpo',
    musc: { ombros: 1, triceps: 0.6, peito: 0.3, abdomen: 0.3 },
    props: [{ t: 'colchonete', z: 0.0 }],
    cam: { alvo: [0, 0.5, 0.0], dist: 3.4, az: 75, el: 12 },
    base: { p: [0.1, 0.17, -0.4], dp: [0.05, -0.85, 0.5], j: [0, -0.6, 0.8], m: [0.26, 0.05, 0.42], c: [0.5, 0.3, -1] },
    kf: [
      { pel: [0, 0.97, -0.08], pr: [138, 0, 0], cab: [-20, 0, 0] },
      { pel: [0, 0.86, -0.02], pr: [143, 0, 0], cab: [-38, 0, 0] },
    ],
    seq: ida('Desce', 1.5, 0.5, 'Sobe', 1, 1, { t1: 0.2 }),
    passos: [
      'Comece numa flexão e caminhe com os pés para perto das mãos, quadril bem alto (um "V" invertido).',
      'Dobre os cotovelos levando a cabeça em direção ao chão, à frente das mãos.',
      'Desça até a cabeça quase tocar o chão.',
      'Empurre o chão para voltar, mantendo o quadril alto.',
    ],
    evite: ['Abaixar o quadril (vira flexão normal)', 'Cotovelos muito abertos', 'Bater a cabeça no chão'],
    resp: 'Inspire descendo, expire subindo.',
  },

  elevacao_lateral: {
    nome: 'Elevação lateral',
    grupo: 'Ombros',
    equip: 'Halteres',
    musc: { ombros: 1, trapezio: 0.35 },
    props: [{ t: 'halteres', eixo: 'z' }],
    cam: { alvo: [0, 1.1, 0], dist: 3.8, az: 15, el: 10 },
    base: { pr: [6, 0, 0], mRef: 'arcoW', c: [0, 0.6, -1] },
    kf: [{ m: [80, 8, 0.58] }, { m: [80, 88, 0.585] }],
    seq: ida('Sobe', 1, 1, 'Desce', 1.6, 0.5, { h1: 'Segure', t1: 0.3 }),
    passos: [
      'Em pé, halteres ao lado do corpo, tronco levemente inclinado à frente.',
      'Cotovelos um pouco dobrados (e assim ficam).',
      'Suba os braços pelas laterais até a altura dos ombros, como se fosse "abrir asas".',
      'Desça devagar, sem deixar os halteres caírem.',
    ],
    evite: ['Subir acima da linha dos ombros', 'Usar o embalo do corpo', 'Encolher os ombros'],
    resp: 'Expire subindo, inspire descendo.',
  },

  elevacao_frontal: {
    nome: 'Elevação frontal',
    grupo: 'Ombros',
    equip: 'Halteres',
    musc: { ombros: 1, peito: 0.3, trapezio: 0.3 },
    props: [{ t: 'halteres', eixo: 'x' }],
    cam: { alvo: [0, 1.1, 0.1], dist: 3.8, az: 60, el: 10 },
    base: { mRef: 'arcoW', c: [1, 0, -0.3] },
    kf: [{ m: [12, 10, 0.6] }, { m: [10, 88, 0.6] }],
    seq: ida('Sobe', 1, 1, 'Desce', 1.6, 0.5, { h1: 'Segure', t1: 0.3 }),
    passos: [
      'Em pé, halteres na frente das coxas, palmas para trás.',
      'Com os braços quase esticados, suba à frente até a altura dos ombros.',
      'Segure um instante lá em cima.',
      'Desça devagar até a posição inicial.',
    ],
    evite: ['Jogar o tronco para trás', 'Subir acima da cabeça', 'Fazer com pressa'],
    resp: 'Expire subindo, inspire descendo.',
  },

  crucifixo_inverso: {
    nome: 'Crucifixo inverso',
    grupo: 'Ombros',
    equip: 'Halteres',
    musc: { ombros: 1, costas: 0.6, trapezio: 0.6 },
    props: [{ t: 'halteres', eixo: 'z' }],
    cam: { alvo: [0, 0.95, 0], dist: 3.6, az: 145, el: 25, capaAz: 135 },
    base: { pel: [0, 0.92, -0.18], pr: [65, 0, 0], esp: [5, 0, 0], cab: [-35, 0, 0], p: [0.13, 0.08, 0], j: [0.2, 0, 1], dp: PE_RETO, mRef: 'arcoW', c: [0, 1, 0.2] },
    kf: [{ m: [85, 6, 0.58] }, { m: [88, 84, 0.58] }],
    seq: ida('Abre', 1, 1, 'Desce', 1.5, 0.5, { h1: 'Contraia', t1: 0.35 }),
    passos: [
      'Incline o tronco à frente com as costas retas, halteres pendurados abaixo do peito.',
      'Cotovelos levemente dobrados.',
      'Abra os braços para os lados até a linha dos ombros, juntando as escápulas.',
      'Desça devagar.',
    ],
    evite: ['Levantar o tronco junto', 'Usar peso demais e dar trancos', 'Curvar as costas'],
    resp: 'Expire abrindo, inspire descendo.',
  },

  encolhimento: {
    nome: 'Encolhimento',
    grupo: 'Ombros',
    equip: 'Halteres',
    musc: { trapezio: 1, antebraco: 0.4 },
    props: [{ t: 'halteres', eixo: 'z' }],
    cam: { alvo: [0, 1.2, 0], dist: 3.4, az: 35, el: 10 },
    base: { mRef: 'peito', m: [0.215, -0.4, 0.02], c: [0.3, -0.2, -1] },
    kf: [{ omb: [0, 0] }, { omb: [0.07, -0.01] }],
    seq: ida('Sobe', 0.7, 1, 'Desce', 1.2, 0.5, { h1: 'Segure', t1: 0.6 }),
    passos: [
      'Em pé, halteres ao lado do corpo, braços esticados.',
      'Suba os ombros em direção às orelhas, sem dobrar os cotovelos.',
      'Segure 1 segundo lá em cima.',
      'Desça devagar até alongar.',
    ],
    evite: ['Girar os ombros', 'Dobrar os braços', 'Projetar a cabeça para a frente'],
    resp: 'Expire subindo, inspire descendo.',
  },

  // ================= BRAÇOS =================
  rosca_direta: {
    nome: 'Rosca direta',
    grupo: 'Bíceps',
    equip: 'Barra',
    musc: { biceps: 1, antebraco: 0.5, ombros: 0.2 },
    props: [{ t: 'barra', comp: 1.25, anilha: 0.15 }],
    cam: { alvo: [0, 1.1, 0], dist: 3.4, az: 55, el: 10 },
    base: { c: [0.15, -0.3, -1] },
    kf: [{ m: [0.2, 0.905, 0.1] }, { m: [0.2, 1.37, 0.2] }],
    seq: ida('Sobe', 1, 1, 'Desce', 1.7, 0.5, { h1: 'Contraia', t1: 0.35 }),
    passos: [
      'Em pé, barra com as palmas para cima, mãos na largura dos ombros.',
      'Cotovelos colados ao corpo (eles não saem do lugar).',
      'Suba a barra dobrando os cotovelos até perto dos ombros.',
      'Desça devagar até esticar os braços.',
    ],
    evite: ['Balançar o tronco', 'Levar os cotovelos para a frente', 'Descer sem controle'],
    resp: 'Expire subindo, inspire descendo.',
  },

  rosca_martelo: {
    nome: 'Rosca martelo',
    grupo: 'Bíceps',
    equip: 'Halteres',
    musc: { biceps: 1, antebraco: 0.8 },
    props: [{ t: 'halteres', eixo: 'sag' }],
    cam: { alvo: [0, 1.1, 0], dist: 3.4, az: 40, el: 10 },
    base: { c: [0.2, -0.3, -1] },
    kf: [
      { mE: [0.22, 0.905, 0.05], mD: [-0.22, 0.905, 0.05] },
      { mE: [0.21, 1.36, 0.19], mD: [-0.22, 0.905, 0.05] },
      { mE: [0.22, 0.905, 0.05], mD: [-0.21, 1.36, 0.19] },
    ],
    seq: [[0, 1, 1, 'Sobe (esq.)', 1], [1, 1, 0.3, 'Contraia', 0.9], [1, 0, 1.5, 'Desce', 0.5], [0, 2, 1, 'Sobe (dir.)', 1], [2, 2, 0.3, 'Contraia', 0.9], [2, 0, 1.5, 'Desce', 0.5], [0, 0, 0.3, '', 0.3]],
    passos: [
      'Em pé, um halter em cada mão, palmas viradas para o corpo (pegada neutra).',
      'Cotovelos colados ao corpo.',
      'Suba um halter de cada vez, sem girar o punho (o polegar aponta para cima).',
      'Desça devagar e troque de braço.',
    ],
    evite: ['Balançar o corpo', 'Girar o punho', 'Afastar o cotovelo do corpo'],
    resp: 'Expire subindo, inspire descendo.',
  },

  triceps_corda: {
    nome: 'Tríceps na polia (corda)',
    grupo: 'Tríceps',
    equip: 'Polia alta (corda)',
    musc: { triceps: 1, antebraco: 0.2 },
    props: [{ t: 'polia', topo: [0, 2.02, 0.4], pega: 'corda', atras: 0.18 }],
    cam: { alvo: [0, 1.15, 0.1], dist: 3.5, az: 62, el: 10 },
    base: { pr: [10, 0, 0], c: [0.15, -0.4, -1], p: [0.13, 0.08, -0.04] },
    kf: [{ m: [0.08, 1.2, 0.33] }, { m: [0.17, 0.9, 0.2] }],
    seq: ida('Empurra', 0.9, 1, 'Volta', 1.4, 0.5, { h1: 'Contraia', t1: 0.35, t2: 0.3 }),
    passos: [
      'De frente para a polia, pegue a corda com as palmas viradas uma para a outra.',
      'Cotovelos colados ao corpo e tronco levemente inclinado à frente.',
      'Empurre a corda para baixo até esticar os braços, abrindo as pontas no final.',
      'Volte devagar até os antebraços passarem um pouco da linha do chão.',
    ],
    evite: ['Afastar os cotovelos do corpo', 'Usar o peso do corpo para empurrar', 'Subir as mãos até o rosto'],
    resp: 'Expire empurrando, inspire voltando.',
  },

  frances: {
    nome: 'Tríceps francês',
    grupo: 'Tríceps',
    equip: 'Halter',
    musc: { triceps: 1, ombros: 0.2 },
    props: [{ t: 'halterUnico' }],
    cam: { alvo: [0, 1.4, 0], dist: 3.7, az: 70, el: 10 },
    base: { esp: [-3, 0, 0], c: [0.3, 1, 0.25] },
    kf: [
      { mE: [0.035, 2.08, 0.0], mD: [-0.035, 2.08, 0.0] },
      { mE: [0.035, 1.57, -0.21], mD: [-0.035, 1.57, -0.21] },
    ],
    seq: ida('Desce', 1.6, 0.5, 'Sobe', 1.1, 1, { h2: '', t2: 0.35 }),
    passos: [
      'Segure um halter com as duas mãos acima da cabeça, braços esticados.',
      'Cotovelos apontando para cima e perto da cabeça.',
      'Desça o halter atrás da cabeça dobrando só os cotovelos.',
      'Suba esticando os braços de novo.',
    ],
    evite: ['Abrir os cotovelos para os lados', 'Arquear a lombar', 'Mexer o braço (só o antebraço se move)'],
    resp: 'Inspire descendo, expire subindo.',
  },

  triceps_testa: {
    nome: 'Tríceps testa',
    grupo: 'Tríceps',
    equip: 'Barra e banco',
    musc: { triceps: 1 },
    props: [{ t: 'banco', p: [0, 0, -0.15], comp: 1.25, alt: 0.42 }, { t: 'barra', comp: 1.2, anilha: 0.13 }],
    cam: { alvo: [0, 0.75, -0.1], dist: 3.2, az: 65, el: 22 },
    base: { ...NO_BANCO, c: [0.15, 1, 0.45] },
    kf: [{ m: [0.15, 1.14, -0.36] }, { m: [0.15, 0.78, -0.52] }],
    seq: ida('Desce', 1.6, 0.5, 'Sobe', 1.1, 1, { t1: 0.2 }),
    passos: [
      'Deite no banco com a barra acima do peito, pegada fechada.',
      'Mantenha os braços parados, cotovelos apontando para o teto.',
      'Dobre só os cotovelos descendo a barra até perto da testa.',
      'Estique os braços de volta.',
    ],
    evite: ['Abrir os cotovelos', 'Mexer os ombros', 'Descer rápido perto do rosto'],
    resp: 'Inspire descendo, expire subindo.',
  },

  banco_triceps: {
    nome: 'Tríceps no banco',
    grupo: 'Tríceps',
    equip: 'Banco ou cadeira',
    musc: { triceps: 1, peito: 0.4, ombros: 0.45 },
    props: [{ t: 'banco', p: [0, 0, -0.32], comp: 1.2, alt: 0.42, ry: 90 }],
    cam: { alvo: [0, 0.6, 0.2], dist: 3.4, az: 75, el: 12 },
    base: { m: [0.2, 0.5, -0.2], c: [0, 0.2, -1], p: [0.13, 0.09, 0.74], j: [0.15, 1, 0.3], dp: [0.1, 0.55, 0.83] },
    kf: [
      { pel: [0, 0.585, 0.03], pr: [4, 0, 0] },
      { pel: [0, 0.33, 0.06], pr: [6, 0, 0] },
    ],
    seq: ida('Desce', 1.5, 0.5, 'Sobe', 1, 1, { t1: 0.2 }),
    passos: [
      'Apoie as mãos na beirada do banco, dedos para a frente, e estique as pernas.',
      'Afaste o quadril do banco, braços esticados.',
      'Desça dobrando os cotovelos para trás até uns 90°.',
      'Empurre o banco para subir.',
    ],
    evite: ['Abrir os cotovelos', 'Descer demais (força o ombro)', 'Afastar muito o corpo do banco'],
    resp: 'Inspire descendo, expire subindo.',
  },

  // ================= ABDÔMEN =================
  prancha: {
    nome: 'Prancha',
    grupo: 'Abdômen',
    equip: 'Peso do corpo',
    musc: { abdomen: 1, lombar: 0.4, ombros: 0.4, gluteos: 0.35, quadriceps: 0.2 },
    props: [{ t: 'colchonete', z: -0.2 }],
    cam: { alvo: [0, 0.3, -0.2], dist: 3.4, az: 68, el: 14 },
    base: { cab: [-10, 0, 0], p: [0.09, 0.165, -0.95], dp: PE_PONTA, j: [0, -1, 0], m: [0.11, 0.055, 0.78], c: [0.15, -1, -0.5] },
    kf: [{ pel: [0, 0.285, -0.04], pr: [82.5, 0, 0] }, { pel: [0, 0.297, -0.04], pr: [82, 0, 0] }],
    seq: [[0, 1, 2, 'Segure firme', 0.85], [1, 0, 2, 'Respire', 0.85]],
    capa: 0,
    passos: [
      'Apoie os antebraços no chão, cotovelos embaixo dos ombros.',
      'Estique as pernas e fique na ponta dos pés.',
      'Deixe o corpo reto como uma tábua: contraia abdômen e glúteos.',
      'Segure o tempo combinado respirando normalmente.',
    ],
    evite: ['Quadril caído (dói a lombar)', 'Quadril muito alto', 'Prender a respiração'],
    resp: 'Respire devagar o tempo todo, sem soltar o abdômen.',
  },

  abdominal: {
    nome: 'Abdominal',
    grupo: 'Abdômen',
    equip: 'Peso do corpo',
    musc: { abdomen: 1 },
    props: [{ t: 'colchonete', z: -0.1 }],
    cam: { alvo: [0, 0.3, 0], dist: 3.0, az: 70, el: 20 },
    base: { ...NO_CHAO, mRef: 'peito', mE: [-0.07, 0.13, 0.15], mD: [0.07, 0.11, 0.17], c: [1, -0.5, 0], p: [0.13, 0.08, 0.55], j: [0.15, 1, 0.3], dp: PE_RETO },
    kf: [{}, { esp: [36, 0, 0], cab: [12, 0, 0] }],
    seq: ida('Sobe', 0.9, 1, 'Desce', 1.4, 0.5, { h1: 'Contraia', t1: 0.4, t2: 0.3 }),
    passos: [
      'Deite de barriga para cima, joelhos dobrados e pés no chão.',
      'Cruze os braços no peito (ou mãos leves atrás da cabeça, sem puxar).',
      'Tire os ombros do chão "enrolando" a coluna, olhando para o teto.',
      'Desça devagar sem relaxar por completo.',
    ],
    evite: ['Puxar o pescoço com as mãos', 'Subir com embalo', 'Tirar a lombar do chão'],
    resp: 'Expire subindo, inspire descendo.',
  },

  infra: {
    nome: 'Abdominal infra',
    grupo: 'Abdômen',
    equip: 'Peso do corpo',
    musc: { abdomen: 1, quadriceps: 0.3 },
    props: [{ t: 'colchonete', z: 0.1 }],
    cam: { alvo: [0, 0.35, 0.1], dist: 3.3, az: 80, el: 18 },
    base: { ...NO_CHAO, m: [0.26, 0.045, 0.05], c: [1, 0.5, 0], dpLivre: true },
    kf: [
      { p: [0.08, 0.3, 0.98], j: [0, 1, 0.1] },
      { pr: [-96, 0, 0], p: [0.08, 1.0, 0.25], j: [0, 0.3, -1] },
    ],
    seq: ida('Sobe', 1.2, 1, 'Desce', 1.8, 0.6, { h1: 'Segure', t1: 0.3, t2: 0.3 }),
    passos: [
      'Deite de barriga para cima com as mãos no chão ao lado do quadril.',
      'Pernas esticadas e juntas, um pouco acima do chão.',
      'Suba as pernas até ficarem na vertical, tirando levemente o quadril do chão no final.',
      'Desça devagar sem encostar os pés no chão.',
    ],
    evite: ['Arquear a lombar na descida', 'Usar o embalo das pernas', 'Prender a respiração'],
    resp: 'Expire subindo, inspire descendo.',
  },

  escalador: {
    nome: 'Escalador (mountain climber)',
    grupo: 'Abdômen',
    equip: 'Peso do corpo',
    musc: { abdomen: 1, quadriceps: 0.45, ombros: 0.45, peito: 0.3 },
    props: [{ t: 'colchonete', z: -0.25 }],
    cam: { alvo: [0, 0.4, -0.2], dist: 3.5, az: 68, el: 15 },
    base: { ...PRANCHA_ALTA, pr: [70, 0, 0], c: [0.4, 0, -1] },
    kf: [
      {},
      { pel: [0, 0.49, -0.06], pr: [68, 0, 0], pE: [0.1, 0.2, -0.12], jE: [0.1, -1, 0.6] },
      { pel: [0, 0.49, -0.06], pr: [68, 0, 0], pD: [-0.1, 0.2, -0.12], jD: [-0.1, -1, 0.6] },
    ],
    seq: [[1, 2, 0.42, 'Troca', 1, 0.03], [2, 1, 0.42, 'Troca', 1, 0.03]],
    capa: 2,
    passos: [
      'Comece na posição de flexão, mãos embaixo dos ombros.',
      'Traga um joelho em direção ao peito.',
      'Troque as pernas num pulinho, rápido, como se estivesse correndo.',
      'Mantenha o quadril baixo e o abdômen firme o tempo todo.',
    ],
    evite: ['Quadril alto', 'Mãos fora da linha dos ombros', 'Perder o ritmo da respiração'],
    resp: 'Respire curto e constante, no ritmo das trocas.',
  },

  // ================= GLÚTEOS =================
  ponte: {
    nome: 'Ponte de glúteo',
    grupo: 'Glúteos',
    equip: 'Peso do corpo',
    musc: { gluteos: 1, posterior: 0.6, lombar: 0.3, abdomen: 0.2 },
    props: [{ t: 'colchonete', z: 0.0 }],
    cam: { alvo: [0, 0.3, 0.1], dist: 3.2, az: 75, el: 16 },
    base: { p: [0.13, 0.08, 0.56], dp: PE_RETO, j: [0.1, 1, 0.25], m: [0.28, 0.045, 0.2], c: [1, 0.4, 0] },
    kf: [
      { pel: [0, 0.14, 0.1], pr: [-90, 0, 0] },
      { pel: [0, 0.4, 0.06], pr: [-122, 0, 0], cab: [30, 0, 0] },
    ],
    seq: ida('Sobe', 1, 1, 'Desce', 1.4, 0.5, { h1: 'Contraia', t1: 0.6, eh1: 0.95, t2: 0.35 }),
    passos: [
      'Deite de barriga para cima, joelhos dobrados e pés no chão, perto do glúteo.',
      'Braços ao lado do corpo.',
      'Empurre o chão com os calcanhares e suba o quadril até alinhar joelhos, quadril e ombros.',
      'Aperte o glúteo lá em cima e desça devagar.',
    ],
    evite: ['Arquear a lombar para subir mais', 'Empurrar com a ponta dos pés', 'Abrir os joelhos'],
    resp: 'Expire subindo, inspire descendo.',
  },

  // ================= CARDIO =================
  polichinelo: {
    nome: 'Polichinelo',
    grupo: 'Cardio',
    equip: 'Peso do corpo',
    musc: { panturrilha: 0.6, ombros: 0.6, quadriceps: 0.4, gluteos: 0.4 },
    props: [],
    cam: { alvo: [0, 1.05, 0], dist: 4.1, az: 20, el: 10 },
    base: { mRef: 'arcoW', c: [0.2, 0.2, -1], j: [0.4, 0, 1] },
    kf: [
      { m: [85, 6, 0.6], p: [0.09, 0.08, 0], dp: PE_RETO },
      { pel: [0, 0.95, 0], m: [80, 168, 0.6], p: [0.36, 0.08, 0], dp: [0.35, 0, 1] },
    ],
    seq: [[0, 1, 0.36, 'Abre', 1, 0.07], [1, 0, 0.36, 'Fecha', 0.8, 0.07]],
    passos: [
      'Em pé, pés juntos e braços ao lado do corpo.',
      'Num pulinho, abra as pernas e suba os braços por cima da cabeça.',
      'No próximo pulinho, feche as pernas e desça os braços.',
      'Caia sempre na ponta dos pés, com os joelhos macios.',
    ],
    evite: ['Cair com o calcanhar', 'Joelhos travados', 'Braços dobrados pela metade'],
    resp: 'Respire no ritmo dos saltos.',
  },

  burpee: {
    nome: 'Burpee',
    grupo: 'Cardio',
    equip: 'Peso do corpo',
    musc: { quadriceps: 0.8, gluteos: 0.6, peito: 0.6, ombros: 0.6, abdomen: 0.5, panturrilha: 0.4, triceps: 0.4 },
    props: [{ t: 'colchonete', z: -0.3 }],
    cam: { alvo: [0, 0.75, -0.2], dist: 4.1, az: 68, el: 12 },
    base: { p: [0.15, 0.08, 0], dp: [0.2, 0, 1], j: [0.3, 0, 1], c: [0.4, 0, -1] },
    kf: [
      { m: [0.22, 0.9, 0.03] },
      { pel: [0, 0.4, -0.12], pr: [55, 0, 0], esp: [10, 0, 0], cab: [-25, 0, 0], m: [0.25, 0.05, 0.42], c: [0.6, 0.35, -1] },
      { ...PRANCHA_ALTA },
      { pel: [0, 1.22, 0.02], pr: [-3, 0, 0], m: [0.2, 2.3, 0.04], c: [1, 0, 0], p: [0.13, 0.3, 0], dp: [0.1, -0.5, 0.86], j: [0.15, 0, 1] },
    ],
    seq: [[0, 1, 0.5, 'Agacha', 0.7], [1, 2, 0.38, 'Pés para trás', 0.9], [2, 2, 0.25, 'Prancha', 0.8], [2, 1, 0.38, 'Pés para frente', 0.9], [1, 3, 0.42, 'Salta!', 1], [3, 0, 0.36, 'Aterrissa', 0.6], [0, 0, 0.35, '', 0.3]],
    capa: 2,
    passos: [
      'Em pé, agache e apoie as mãos no chão à frente dos pés.',
      'Jogue os pés para trás e fique em posição de prancha (pode fazer uma flexão).',
      'Traga os pés de volta para perto das mãos.',
      'Salte para cima esticando os braços e caia macio.',
    ],
    evite: ['Quadril caído na prancha', 'Cair com as pernas travadas', 'Curvar as costas ao agachar'],
    resp: 'Expire no salto; respire curto no resto.',
  },

  corrida: {
    nome: 'Corrida (no lugar)',
    grupo: 'Cardio',
    equip: 'Peso do corpo',
    musc: { quadriceps: 0.6, panturrilha: 0.6, posterior: 0.5, gluteos: 0.5, abdomen: 0.3 },
    props: [],
    cam: { alvo: [0, 1.0, 0], dist: 3.8, az: 60, el: 10 },
    base: { pel: [0, 0.97, 0.02], pr: [6, 0, 0], mRef: 'peito', c: [0.2, -0.5, -1] },
    kf: [
      { mE: [0.21, -0.12, -0.18], mD: [-0.17, -0.05, 0.26], pE: [0.1, 0.48, 0.12], jE: [0.1, 0.2, 1], pD: [-0.1, 0.08, -0.02], jD: [-0.12, 0, 1], dpE: [0.05, -0.45, 0.89], dpD: [-0.08, 0, 1] },
      { mE: [0.17, -0.05, 0.26], mD: [-0.21, -0.12, -0.18], pE: [0.1, 0.08, -0.02], jE: [0.12, 0, 1], pD: [-0.1, 0.48, 0.12], jD: [-0.1, 0.2, 1], dpE: [0.08, 0, 1], dpD: [-0.05, -0.45, 0.89] },
    ],
    seq: [[0, 1, 0.34, 'Passada', 1, 0.05], [1, 0, 0.34, 'Passada', 1, 0.05]],
    passos: [
      'Em pé, tronco levemente inclinado à frente e abdômen firme.',
      'Suba um joelho de cada vez, apoiando na ponta do pé.',
      'Balance os braços dobrados em 90°, ao contrário das pernas.',
      'Mantenha um ritmo que dê para conversar com dificuldade.',
    ],
    evite: ['Bater o calcanhar com força', 'Ombros tensos lá em cima', 'Olhar para baixo'],
    resp: 'Respire pelo nariz e pela boca, num ritmo constante.',
  },
};

// -------------------------------------------------------------
// Reconhecer o movimento pelo NOME do exercício
// -------------------------------------------------------------
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Do mais específico para o mais geral. */
const REGRAS = [
  [/supino.*inclin/, 'supino_inclinado'],
  [/supino.*halter|halter.*supino/, 'supino_halteres'],
  [/supino/, 'supino_reto'],
  [/crucifixo.*invers|voador.*invers|reverse|posterior de ombro|face ?pull/, 'crucifixo_inverso'],
  [/crucifixo|voador|peck|fly|crossover|cross over/, 'crucifixo'],
  [/pike/, 'pike'],
  [/flexao|push.?up|apoio de frente/, 'flexao'],
  [/barra fixa|pull.?up|chin.?up|graviton/, 'barra_fixa'],
  [/puxada|pulldown|pull down|pulley/, 'puxada'],
  [/remada.*mochila/, 'remada_mochila'],
  [/remada.*(baixa|sentad|maquina|polia|cabo|triangulo)/, 'remada_baixa'],
  [/remada|row/, 'remada_curvada'],
  [/stiff|romeno|rdl/, 'stiff'],
  [/terra|deadlift/, 'terra'],
  [/superman|extensao lombar|hiperextensao/, 'superman'],
  [/leg ?press|legpress/, 'leg_press'],
  [/extensora/, 'extensora'],
  [/flexora|leg curl/, 'flexora'],
  [/panturrilha|gemeo|calf/, 'panturrilha'],
  [/agachamento.*(peso do corpo|corporal|sem peso|livre sem)|air squat/, 'agachamento_corpo'],
  [/bulgaro|afundo|avanco|passada|lunge/, 'afundo'],
  [/agachamento|squat|hack|smith/, 'agachamento'],
  [/desenvolvimento|militar|shoulder press|arnold/, 'desenvolvimento'],
  [/elevacao.*lateral|lateral raise/, 'elevacao_lateral'],
  [/elevacao.*frontal|front raise/, 'elevacao_frontal'],
  [/encolhimento|shrug/, 'encolhimento'],
  [/martelo|hammer/, 'rosca_martelo'],
  [/rosca|biceps|curl/, 'rosca_direta'],
  [/testa|skull/, 'triceps_testa'],
  [/frances|overhead|nuca/, 'frances'],
  [/(triceps|mergulho).*(banco|cadeira)|banco.*triceps|paralela|mergulho|dips/, 'banco_triceps'],
  [/triceps|pushdown|corda/, 'triceps_corda'],
  [/prancha|plank/, 'prancha'],
  [/escalador|mountain/, 'escalador'],
  [/infra|elevacao de pernas|leg raise/, 'infra'],
  [/abdominal|crunch|abdomen/, 'abdominal'],
  [/ponte|elevacao pelvica|hip thrust|glute bridge|gluteo/, 'ponte'],
  [/burpee/, 'burpee'],
  [/polichinelo|jumping jack/, 'polichinelo'],
  [/corrida|correr|esteira|trote|run|caminhada|skipping/, 'corrida'],
];

/** Quando o nome não diz nada: um movimento típico do grupo. */
const DO_GRUPO = {
  Peito: 'supino_reto', Costas: 'remada_curvada', Pernas: 'agachamento', Ombros: 'desenvolvimento',
  'Bíceps': 'rosca_direta', 'Tríceps': 'triceps_corda', 'Abdômen': 'abdominal', 'Glúteos': 'ponte',
  Panturrilha: 'panturrilha', Cardio: 'polichinelo',
};

/**
 * Qual movimento 3D mostrar para um exercício.
 * @returns {{ id: string, exato: boolean } | null}
 */
export function identificarMovimento(ex) {
  if (!ex) return null;
  if (ex.anim && MOVIMENTOS[ex.anim]) return { id: ex.anim, exato: true };
  const n = norm(ex.nome);
  for (const [re, id] of REGRAS) if (re.test(n)) return { id, exato: true };
  const g = DO_GRUPO[ex.grupo];
  return g ? { id: g, exato: false } : null;
}

/** Lista para a biblioteca (na ordem dos grupos do app). */
export const ORDEM_GRUPOS = ['Peito', 'Costas', 'Pernas', 'Glúteos', 'Panturrilha', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Cardio'];
export function listaMovimentos() {
  return Object.entries(MOVIMENTOS)
    .map(([id, m]) => ({ id, ...m }))
    .sort((a, b) => ORDEM_GRUPOS.indexOf(a.grupo) - ORDEM_GRUPOS.indexOf(b.grupo) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Nome dos músculos para a legenda. */
export const NOMES_MUSCULOS = {
  peito: 'Peitoral', costas: 'Dorsais', trapezio: 'Trapézio', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps',
  antebraco: 'Antebraço', abdomen: 'Abdômen', lombar: 'Lombar', gluteos: 'Glúteos', quadriceps: 'Quadríceps',
  posterior: 'Posterior da coxa', panturrilha: 'Panturrilha',
};
