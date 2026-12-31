/**
 * Dados conferidos em fontes dos fabricantes em 2026-12-30. Ver relatorio-conferencia.md.
 * `null` = NÃO confirmado: mostre "não confirmado" na interface, não preencha por suposição.
 *
 * VISTAS: cada `rows` é o que a pessoa vê, de cima para baixo e da esquerda para a direita,
 * com a trava voltada para CIMA (exceto relé, ver `orientation`).
 * wireSide = olhando a face por onde os fios entram. matingSide = olhando a face de encaixe.
 */
export type Status = 'confirmed' | 'derived' | 'unconfirmed';
export type SourceId = keyof typeof SOURCES;

export const SOURCES = {
  DT04_4P: { title: 'Deutsch, desenho DT04-4P rev B', url: 'https://www.farnell.com/cad/2327006.pdf' },
  DT06_4S: { title: 'Deutsch, desenho DT06-4S rev B', url: 'https://www.farnell.com/cad/2327010.pdf' },
  DT_CAT: { title: 'TE, catálogo DT inline', url: 'https://www.te.com/content/dam/te-com/documents/industrial-and-commercial-transportation/global/dt-inline-catalog.pdf' },
  DT_APP: { title: 'TE, Application Specification da série DT', url: 'https://docs.rs-online.com/9955/A700000011098985.pdf' },
  DTM04_3P: { title: 'Deutsch, desenho DTM04-3P rev A', url: 'https://www.farnell.com/cad/2829943.pdf' },
  DTM06_3S: { title: 'Deutsch, desenho DTM06-3S-E007 rev A', url: 'https://www.farnell.com/cad/2829954.pdf' },
  DTM04_6P: { title: 'Deutsch, desenho DTM04-6P rev B', url: 'https://www.farnell.com/cad/2829946.pdf' },
  DTM06_6S: { title: 'Deutsch, desenho DTM06-6S rev A', url: 'https://www.farnell.com/cad/2700485.pdf' },
  DTM_APP: { title: 'TE 114-151010 rev D2, série DTM', url: 'https://www.farnell.com/datasheets/4800282.pdf' },
  CONTACTS: { title: 'TE 0425-015-0000 rev V1, contatos Deutsch', url: 'https://www.farnell.com/datasheets/2631395.pdf' },
  CCS: { title: 'Deutsch, Common Contact System (alicate HDT-48-00)', url: 'https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/411/Common_Contact_System_Man.pdf' },
  SS_CAT: { title: 'TE 1654292-2, catálogo AMP Superseal 1.5', url: 'https://www.farnell.com/datasheets/2620577.pdf' },
  SS_282087: { title: 'TE, desenho 282087 rev C3', url: 'https://www.farnell.com/cad/2620586.pdf' },
  SS_282105: { title: 'TE, desenho 282105 rev B5', url: 'https://www.farnell.com/cad/3630638.pdf' },
  SUMI_MT: { title: 'Sumitomo Wiring Systems, MT Sealed Series', url: 'https://www.dalroad.com/wp-content/uploads/2015/06/MT-sealed-series.pdf' },
  SUMI_HM: { title: 'Sumitomo Wiring Systems, HM Sealed Series', url: 'https://www.dalroad.com/wp-content/uploads/2015/06/HM-sealed-series.pdf' },
  SUMI_HW: { title: 'Sumitomo Wiring Systems, HW Sealed Series', url: 'https://www.dalroad.com/wp-content/uploads/2015/06/HW-sealed-series.pdf' },
  RELAY_TE: { title: 'TE, Power Relay B V23234 (Mini ISO)', url: 'https://www.farnell.com/datasheets/1558256.pdf' },
  BOSCH_209150: { title: 'Waytek, Bosch 0332209150', url: 'https://www.waytekwire.com/product/bosch-0-332-209-150-mini-relay-SPDT-30A-12VDC-with-plastic-bracket' },
  BOSCH_019150: { title: 'Bosch, 0332019150', url: 'https://ap-ecat.boschaftermarket.com/PH/en_PH/products/0332019150' },
  HPA: { title: 'HP Academy, corrente M22759/16', url: 'https://www.hpacademy.com/assets/Course-Content/Wiring-Fundamentals/1dbddd6411/WireGauge-CurrentRating_CheatSheet.pdf' },
  CFR: { title: '33 CFR 183.425, tabela 5 e notas 1 e 2', url: 'https://www.law.cornell.edu/cfr/text/33/183.425' },
  LITTELFUSE: { title: 'Littelfuse, catálogo automotivo (cabo de teste por fusível)', url: 'https://www.littelfuse.com/~/media/automotive/catalogs/automotive-passenger-car-catalog.pdf' },
  M22759_16: { title: 'Glenair, M22759/16', url: 'https://www.glenair.com/wire-and-cable/as22759/pdf/m22759-16.pdf' },
  M22759_32: { title: 'NASA NEPP, M22759/32', url: 'https://nepp.nasa.gov/npsl/wire/22759/22759_32.htm' },
  TXL: { title: 'Prysmian, TXL SAE J1128', url: 'https://na.prysmian.com/sites/na.prysmian.com/files/media/documents/DB-F-043H2008%20TXL.pdf' },
  FLRY: { title: 'TME, FLRY-A e FLRY-B', url: 'https://www.tme.com/Document/f8a9a7c10c1c6256b4627461a2c08bec/FLRY_EN.pdf' },
  FT450: { title: 'FuelTech, manual FT450/FT550/FT600, seção 4.1', url: 'https://files.fueltech.com.br/manual/Espanhol/FT450_FT550_FT550LITE_FT600_esp.pdf' },
  SPD_V04: { title: 'Speeduino, manual da placa v0.4', url: 'https://wiki.speeduino.com/en/boards/V04' },
  SPD_V03: { title: 'Speeduino, manual da placa v0.3', url: 'https://wiki.speeduino.com/en/boards/V03' },
  SPD_DROPBEAR: { title: 'Speeduino, manual da Dropbear', url: 'https://wiki.speeduino.com/en/boards/Dropbear' },
  SPD_UA4C: { title: 'Projeto da UA4C (SpeedyBoards)', url: 'https://github.com/turboedge/SpeedyBoards/tree/master/UA4C' },
  SPD_NO2C: { title: 'Projeto da NO2C (SpeedyBoards)', url: 'https://github.com/turboedge/SpeedyBoards/tree/master/NO2C' },
} as const;

export interface Terminal { pn: string; gender: 'pin' | 'socket'; mm2: [number, number]; awg: string; insulationOdMm: [number, number] | null; stripMm: [number, number] | null; style: 'solid' | 'stamped'; sources: SourceId[] }
export interface WireSeal { pn: string; color: string; insulationOdMm: [number, number]; sources: SourceId[] }
export interface CavityView { rows: string[][]; status: Status; sources: SourceId[]; note?: string }
export interface Housing { pn: string; contactGender: 'pin' | 'socket'; ways: number; secondaryLock: string | null; wireSide: CavityView | null; matingSide: CavityView | null; sources: SourceId[] }
export interface Family {
  id: string; name: string; maxContactA: number | null; maxContactASources: SourceId[];
  terminals: Terminal[]; wireSeals: WireSeal[];
  /** Vedação embutida na carcaça: faixa de diâmetro externo do fio. */
  integratedSealOdMm: { standard: [number, number]; thin?: [number, number] } | null;
  cavityPlug: { pn: string; sources: SourceId[] } | null;
  crimpTool: { pn: string; sources: SourceId[] } | null;
  housings: Housing[]; notes: string[];
}

const c = (rows: string[][], ...sources: SourceId[]): CavityView => ({ rows, status: 'confirmed', sources });
/** Face oposta deduzida por espelho horizontal da face numerada no desenho oficial. */
const m = (rows: string[][], ...sources: SourceId[]): CavityView => ({ rows: rows.map((r) => [...r].reverse()), status: 'derived', sources });

const DT4P = [['1', '4'], ['2', '3']], DT4S = [['4', '1'], ['3', '2']];
const DTM3P = [['3', '2', '1']], DTM3S = [['1', '2', '3']];
const DTM6P = [['1', '6'], ['2', '5'], ['3', '4']], DTM6S = [['6', '1'], ['5', '2'], ['4', '3']];
const SS3S = [['3', '2', '1']], SS3P = [['1', '2', '3']];

const SUMI_NOTES = ['O catálogo não traz numeração de cavidades nem corrente máxima. Não exiba números de pino como oficiais: use a pinagem do manual da moto e confira na peça.'];

export const FAMILIES: Family[] = [
  {
    id: 'deutsch_dt', name: 'Deutsch DT', maxContactA: 13, maxContactASources: ['CONTACTS', 'DT_CAT'],
    terminals: [
      { pn: '0460-202-16141', gender: 'pin', mm2: [0.5, 1.5], awg: '20-16', insulationOdMm: null, stripMm: [6.35, 7.92], style: 'solid', sources: ['CONTACTS'] },
      { pn: '0462-201-16141', gender: 'socket', mm2: [0.5, 1.5], awg: '20-16', insulationOdMm: null, stripMm: [6.35, 7.92], style: 'solid', sources: ['CONTACTS'] },
      { pn: '0460-215-16141', gender: 'pin', mm2: [2, 2], awg: '14', insulationOdMm: null, stripMm: [6.35, 7.92], style: 'solid', sources: ['CONTACTS'] },
      { pn: '0462-209-16141', gender: 'socket', mm2: [2, 2], awg: '14', insulationOdMm: null, stripMm: [6.35, 7.92], style: 'solid', sources: ['CONTACTS'] },
    ],
    wireSeals: [], integratedSealOdMm: { standard: [2.23, 3.68], thin: [1.35, 3.05] },
    cavityPlug: { pn: '114017', sources: ['DT_APP'] }, crimpTool: { pn: 'HDT-48-00', sources: ['CCS'] },
    housings: [
      { pn: 'DT04-4P', contactGender: 'pin', ways: 4, secondaryLock: 'W4P', wireSide: c(DT4P, 'DT04_4P'), matingSide: m(DT4P, 'DT04_4P'), sources: ['DT04_4P', 'DT_CAT'] },
      { pn: 'DT06-4S', contactGender: 'socket', ways: 4, secondaryLock: 'W4S-P012', wireSide: c(DT4S, 'DT06_4S'), matingSide: m(DT4S, 'DT06_4S'), sources: ['DT06_4S', 'DT_CAT'] },
    ],
    notes: ['Fio com isolação abaixo de 2,23 mm pede carcaça com vedação fina (E-seal, por exemplo sufixo -C015).', 'A corrente real depende também da bitola do fio.'],
  },
  {
    id: 'deutsch_dtm', name: 'Deutsch DTM', maxContactA: 7.5, maxContactASources: ['CONTACTS'],
    terminals: [
      { pn: '0460-202-20141', gender: 'pin', mm2: [0.5, 0.5], awg: '20', insulationOdMm: null, stripMm: [3.96, 5.54], style: 'solid', sources: ['CONTACTS'] },
      { pn: '0462-201-20141', gender: 'socket', mm2: [0.5, 0.5], awg: '20', insulationOdMm: null, stripMm: [3.96, 5.54], style: 'solid', sources: ['CONTACTS'] },
      { pn: '0460-010-20141', gender: 'pin', mm2: [0.75, 1], awg: '18-16', insulationOdMm: null, stripMm: [3.96, 5.54], style: 'solid', sources: ['CONTACTS'] },
      { pn: '0462-005-20141', gender: 'socket', mm2: [0.75, 1], awg: '18-16', insulationOdMm: null, stripMm: [3.96, 5.54], style: 'solid', sources: ['CONTACTS'] },
      { pn: '1060-20-0222', gender: 'pin', mm2: [0.35, 1.5], awg: '22-16', insulationOdMm: [1.3, 2.16], stripMm: [3.81, 5.08], style: 'stamped', sources: ['CONTACTS'] },
      { pn: '1062-20-0222', gender: 'socket', mm2: [0.35, 1.5], awg: '22-16', insulationOdMm: [1.3, 2.16], stripMm: [3.81, 5.08], style: 'stamped', sources: ['CONTACTS'] },
    ],
    wireSeals: [], integratedSealOdMm: { standard: [1.35, 3.05] },
    cavityPlug: { pn: '0413-204-2005', sources: ['DTM_APP'] }, crimpTool: { pn: 'HDT-48-00 (só contato sólido)', sources: ['CCS'] },
    housings: [
      { pn: 'DTM04-3P', contactGender: 'pin', ways: 3, secondaryLock: 'WM-3P', wireSide: c(DTM3P, 'DTM04_3P', 'DTM06_3S'), matingSide: m(DTM3P, 'DTM04_3P', 'DTM06_3S'), sources: ['DTM04_3P'] },
      { pn: 'DTM06-3S', contactGender: 'socket', ways: 3, secondaryLock: 'WM-3S', wireSide: c(DTM3S, 'DTM06_3S'), matingSide: m(DTM3S, 'DTM06_3S'), sources: ['DTM06_3S'] },
      { pn: 'DTM04-6P', contactGender: 'pin', ways: 6, secondaryLock: 'WM-6P', wireSide: c(DTM6P, 'DTM04_6P'), matingSide: m(DTM6P, 'DTM04_6P'), sources: ['DTM04_6P'] },
      { pn: 'DTM06-6S', contactGender: 'socket', ways: 6, secondaryLock: 'WM-6S', wireSide: c(DTM6S, 'DTM06_6S'), matingSide: m(DTM6S, 'DTM06_6S'), sources: ['DTM06_6S'] },
    ],
    notes: ['As fontes divergem no limite inferior: 16-20 AWG na especificação e 16-22 AWG em parte dos desenhos. Para 22 AWG só o contato estampado é listado.'],
  },
  {
    id: 'sumitomo_mt090', name: 'Sumitomo MT090', maxContactA: null, maxContactASources: [],
    terminals: [
      { pn: '1500-0105', gender: 'pin', mm2: [0.3, 1.25], awg: '22-16', insulationOdMm: [1.4, 2.9], stripMm: null, style: 'stamped', sources: ['SUMI_MT'] },
      { pn: '1500-0110', gender: 'socket', mm2: [0.3, 1.25], awg: '22-16', insulationOdMm: [1.4, 2.9], stripMm: null, style: 'stamped', sources: ['SUMI_MT'] },
      { pn: '8230-4408', gender: 'pin', mm2: [2, 2], awg: '14', insulationOdMm: [2, 2.7], stripMm: null, style: 'stamped', sources: ['SUMI_MT'] },
      { pn: '8240-4828', gender: 'socket', mm2: [2, 2], awg: '14', insulationOdMm: [2, 2.7], stripMm: null, style: 'stamped', sources: ['SUMI_MT'] },
    ],
    wireSeals: [
      { pn: '7165-0076', color: 'verde', insulationOdMm: [1.3, 1.7], sources: ['SUMI_MT'] },
      { pn: '7160-8234', color: 'preto', insulationOdMm: [1.7, 2.7], sources: ['SUMI_MT'] },
    ],
    integratedSealOdMm: null, cavityPlug: { pn: '7160-9465', sources: ['SUMI_MT'] }, crimpTool: null,
    housings: [
      { pn: '6187-6561', contactGender: 'pin', ways: 6, secondaryLock: null, wireSide: null, matingSide: null, sources: ['SUMI_MT'] },
      { pn: '6180-6771', contactGender: 'socket', ways: 6, secondaryLock: null, wireSide: null, matingSide: null, sources: ['SUMI_MT'] },
    ],
    notes: [...SUMI_NOTES, 'Selos e tampão acima são da versão com passo de 6 mm.', 'O catálogo marca a série como desatualizada.'],
  },
  {
    id: 'sumitomo_hm090', name: 'Sumitomo HM090', maxContactA: null, maxContactASources: [],
    terminals: [
      { pn: '1500-0105', gender: 'pin', mm2: [0.3, 1.25], awg: '22-16', insulationOdMm: [1.4, 2.9], stripMm: null, style: 'stamped', sources: ['SUMI_HM'] },
      { pn: '1500-0106', gender: 'socket', mm2: [0.3, 1.25], awg: '22-16', insulationOdMm: [1.4, 2.9], stripMm: null, style: 'stamped', sources: ['SUMI_HM'] },
    ],
    wireSeals: [{ pn: '7160-8234', color: 'preto', insulationOdMm: [1.7, 2.7], sources: ['SUMI_HM', 'SUMI_MT'] }],
    integratedSealOdMm: null, cavityPlug: { pn: '7160-9465', sources: ['SUMI_HM'] }, crimpTool: null,
    housings: ([[2, '6187-2801', '6180-2451'], [3, '6187-3801', '6180-3451'], [4, '6187-4441', '6180-4181'], [6, '6187-6801', '6180-6181'], [8, '6187-8691', '6180-8451'], [14, '6188-4691', '6181-4451']] as [number, string, string][])
      .flatMap(([ways, pin, socket]): Housing[] => [
        { pn: pin, contactGender: 'pin', ways, secondaryLock: null, wireSide: null, matingSide: null, sources: ['SUMI_HM'] },
        { pn: socket, contactGender: 'socket', ways, secondaryLock: null, wireSide: null, matingSide: null, sources: ['SUMI_HM'] },
      ]),
    notes: [...SUMI_NOTES, 'Este é o HM090 selado. Existe HM090 não selado, com outras carcaças e terminais, não conferido em catálogo do fabricante.', 'A versão fêmea de 6 vias tem 2 fileiras de 3 cavidades na foto do catálogo, sem números.', 'O catálogo marca a série como desatualizada.'],
  },
  {
    id: 'sumitomo_hw090', name: 'Sumitomo HW090', maxContactA: null, maxContactASources: [],
    terminals: [
      { pn: '1500-0105', gender: 'pin', mm2: [0.3, 1.25], awg: '22-16', insulationOdMm: null, stripMm: null, style: 'stamped', sources: ['SUMI_HW'] },
      { pn: '1500-0106', gender: 'socket', mm2: [0.3, 1.25], awg: '22-16', insulationOdMm: null, stripMm: null, style: 'stamped', sources: ['SUMI_HW'] },
      { pn: '1500-0110', gender: 'socket', mm2: [0.3, 1.25], awg: '22-16', insulationOdMm: null, stripMm: null, style: 'stamped', sources: ['SUMI_HW'] },
    ],
    wireSeals: [
      { pn: '7165-0385', color: 'cinza', insulationOdMm: [1.2, 1.7], sources: ['SUMI_HW'] },
      { pn: '7165-0118', color: 'azul', insulationOdMm: [1.7, 2.4], sources: ['SUMI_HW'] },
      { pn: '7165-0119', color: 'marrom', insulationOdMm: [2.1, 2.9], sources: ['SUMI_HW'] },
    ],
    integratedSealOdMm: null, cavityPlug: { pn: '7161-9787', sources: ['SUMI_HW'] }, crimpTool: null,
    housings: [
      { pn: '6181-0074', contactGender: 'pin', ways: 6, secondaryLock: '6918-0331', wireSide: null, matingSide: null, sources: ['SUMI_HW'] },
      { pn: '6189-0133', contactGender: 'socket', ways: 6, secondaryLock: '6918-0330', wireSide: null, matingSide: null, sources: ['SUMI_HW'] },
    ],
    notes: [...SUMI_NOTES, 'É a família real da carcaça 6189-0133, que o app cadastra como MT090.'],
  },
  {
    id: 'amp_superseal_15', name: 'AMP Superseal 1.5', maxContactA: 14, maxContactASources: ['SS_CAT'],
    terminals: ([['282403-1', 'socket', 0.35, 0.5, 1.2, 1.6], ['282110-1', 'socket', 0.75, 1.5, 1.7, 2.4], ['282466-1', 'socket', 1.5, 2.5, 2.2, 3.3], ['282404-1', 'pin', 0.35, 0.5, 1.2, 1.6], ['282109-1', 'pin', 0.75, 1.5, 1.7, 2.4], ['282465-1', 'pin', 1.5, 2.5, 2.2, 3.3]] as [string, 'pin' | 'socket', number, number, number, number][])
      .map(([pn, gender, a, b, o1, o2]): Terminal => ({ pn, gender, mm2: [a, b], awg: '', insulationOdMm: [o1, o2], stripMm: null, style: 'stamped', sources: ['SS_CAT'] })),
    wireSeals: [
      { pn: '281934-4', color: 'verde', insulationOdMm: [1.2, 1.6], sources: ['SS_CAT'] },
      { pn: '281934-2', color: 'amarelo', insulationOdMm: [1.7, 2.4], sources: ['SS_CAT'] },
      { pn: '281934-3', color: 'vermelho', insulationOdMm: [2.5, 3.3], sources: ['SS_CAT'] },
    ],
    integratedSealOdMm: null, cavityPlug: { pn: '282081-1', sources: ['SS_CAT'] }, crimpTool: { pn: 'TE 539635-1 com matriz 539773-2 (0,35-0,5 mm²) ou TE 58583-1 (0,75-1,5 mm²)', sources: ['SS_CAT'] },
    housings: [
      { pn: '282087-1', contactGender: 'socket', ways: 3, secondaryLock: 'pré-montada na carcaça', wireSide: { rows: SS3S, status: 'derived', sources: ['SS_282087'], note: 'Lida da numeração na vista superior do desenho.' }, matingSide: m(SS3S, 'SS_282087'), sources: ['SS_CAT', 'SS_282087'] },
      { pn: '282105-1', contactGender: 'pin', ways: 3, secondaryLock: 'pré-montada na carcaça', wireSide: { rows: SS3P, status: 'derived', sources: ['SS_282105'], note: 'Lida da numeração na vista do desenho, com o ressalto da trava para cima.' }, matingSide: m(SS3P, 'SS_282105'), sources: ['SS_CAT', 'SS_282105'] },
    ],
    notes: ['A função de cada pino depende do sensor. +5V/terra/sinal em 1/2/3 não é padrão do conector.'],
  },
];

export const MINI_ISO_RELAY = {
  orientation: 'Terminal 30 para baixo. wireSide = lado dos fios do soquete, igual à vista inferior do relé. matingSide = face do soquete onde o relé entra (espelhada).',
  sources: ['RELAY_TE'] as SourceId[],
  /** Grade de 3 linhas x 3 colunas; '' = vazio. */
  wireSide4: [['', '87', ''], ['86', '', '85'], ['', '30', '']],
  wireSide5: [['', '87', ''], ['86', '87a', '85'], ['', '30', '']],
  matingSide4: [['', '87', ''], ['85', '', '86'], ['', '30', '']],
  matingSide5: [['', '87', ''], ['85', '87a', '86'], ['', '30', '']],
  parts: {
    fourPin: { pn: 'TE V23234-B1001-X010', contact: 'NA 30-87', continuousA: { at23C: 50, at85C: 35, at125C: 15 }, sources: ['RELAY_TE'] as SourceId[] },
    fivePin: { pn: 'Bosch 0332209150', contact: 'reversível, 87 NA 30 A e 87a NF 20 A', sources: ['BOSCH_209150'] as SourceId[] },
  },
  warnings: [
    'Relé com diodo: no TE o catodo fica no 86, então 86 é positivo. Confira o desenho gravado no relé.',
    'Existe relé fora do padrão com 30 e 86 trocados. Confira a marcação na peça.',
    'Bosch 0332019150 tem 5 terminais e contato simples. Não use como exemplo de relé de 4 pinos.',
    'O 87a (NF) suporta menos corrente que o 87 (NA).',
  ],
};

export type VerifiedInsulation = 'tefzel' | 'txl' | 'pvc';
/**
 * Limite recomendado para o fio dentro de um chicote de 7 a 24 fios em área quente.
 * txl  = CFR coluna 125 °C x 0,89 (motor) x 0,50 (feixe). pvc = coluna 80 °C x 0,78 x 0,50. Arredondado para baixo a 0,5 A.
 * tefzel = HPA a 80 °C ambiente; acima de 14 AWG a HPA não tem valor e usa-se o do txl, que é classe térmica menor.
 * mm² sem AWG igual usa a bitola AWG menor. 0,35 e 0,5 mm² em txl/pvc: sem ampacidade nas fontes, usa-se o par
 * fusível/cabo de teste da Littelfuse, só como piso provisório.
 */
export const AMPACITY_A: { mm2: number; awg: string; limit: Record<VerifiedInsulation, number>; status: Record<VerifiedInsulation, Status> }[] = [
  { mm2: 0.35, awg: '22', limit: { tefzel: 6, txl: 3, pvc: 3 }, status: { tefzel: 'confirmed', txl: 'unconfirmed', pvc: 'unconfirmed' } },
  { mm2: 0.5, awg: '20', limit: { tefzel: 8, txl: 5, pvc: 5 }, status: { tefzel: 'confirmed', txl: 'unconfirmed', pvc: 'unconfirmed' } },
  { mm2: 0.75, awg: '18', limit: { tefzel: 11, txl: 11, pvc: 5.5 }, status: { tefzel: 'confirmed', txl: 'derived', pvc: 'derived' } },
  { mm2: 1, awg: '17', limit: { tefzel: 11, txl: 11, pvc: 5.5 }, status: { tefzel: 'derived', txl: 'derived', pvc: 'derived' } },
  { mm2: 1.5, awg: '16', limit: { tefzel: 15, txl: 13, pvc: 7.5 }, status: { tefzel: 'confirmed', txl: 'derived', pvc: 'derived' } },
  { mm2: 2.5, awg: '14', limit: { tefzel: 22, txl: 17.5, pvc: 9.5 }, status: { tefzel: 'confirmed', txl: 'derived', pvc: 'derived' } },
  { mm2: 4, awg: '12', limit: { tefzel: 22, txl: 22, pvc: 13.5 }, status: { tefzel: 'derived', txl: 'derived', pvc: 'derived' } },
  { mm2: 6, awg: '10', limit: { tefzel: 31, txl: 31, pvc: 19.5 }, status: { tefzel: 'derived', txl: 'derived', pvc: 'derived' } },
  { mm2: 10, awg: '8', limit: { tefzel: 40, txl: 40, pvc: 27 }, status: { tefzel: 'derived', txl: 'derived', pvc: 'derived' } },
];

/** Valores brutos da fonte, para quem quiser aplicar outros fatores. Fio isolado, fora da área do motor. */
export const CFR_SINGLE_WIRE_A = {
  awg: ['18', '16', '14', '12', '10', '8'], c80: [15, 20, 25, 35, 50, 70], c105: [20, 25, 35, 45, 60, 80], c125: [25, 30, 40, 50, 70, 90],
  engineFactor: { c80: 0.78, c105: 0.85, c125: 0.89 }, bundleFactor: { '3': 0.7, '4-6': 0.6, '7-24': 0.5, '25+': 0.4 }, sources: ['CFR'] as SourceId[],
};

/** M22759/16: resistência máxima a 20 °C (Ω/m), diâmetro externo nominal e peso máximo. */
export const M22759_16 = { sources: ['M22759_16'] as SourceId[], rows: ([['22', 16.2, 0.052, 3.68], ['20', 9.88, 0.06, 5.36], ['18', 6.23, 0.071, 7.89], ['16', 4.81, 0.079, 9.95], ['14', 3.06, 0.093, 14.9], ['12', 2.02, 0.114, 22.6], ['10', 1.26, 0.139, 35.1], ['8', 0.701, 0.199, 63.5]] as [string, number, number, number][])
  .map(([awg, ohmKft, odIn, lbKft]) => ({ awg, ohmPerM: +(ohmKft / 304.8).toFixed(5), odMm: +(odIn * 25.4).toFixed(2), gPerM: +(lbKft * 1.48816).toFixed(1) })) };

/** FuelTech FT450/FT550, conector A de 26 vias. Pinos 17-19 precisam de conferência no diagrama do manual. */
export const FT450_CONNECTOR_A = { status: 'confirmed' as Status, sources: ['FT450'] as SourceId[], pins: {
  '1-6': 'Saídas azuis 1 a 6 (injeção)', '7': 'Terra de potência (preto/branco), direto ao negativo da bateria', '8-11': 'Saídas cinza 1 a 4 (ignição)',
  '12': 'Negativo da bateria (preto)', '13': '+12V pós-relé (vermelho)', '14': 'Saída +5V sensores (verde/vermelho)', '15': 'CAN A (-)', '16': 'CAN A (+)',
  '17-19': 'NÃO CONFIRMADO: fase e rotação', '20-26': 'Entradas brancas 1 a 7' } };
