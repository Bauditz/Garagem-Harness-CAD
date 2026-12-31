export interface GlossaryEntry {
  term: string;
  short: string;
}

/** Explicações curtas usadas pelo "?" das telas e pela aba Aprender. */
export const GLOSSARY = {
  drc: { term: 'Conferência (DRC)', short: 'O app revisa o desenho procurando erros elétricos, como fio fino demais ou fusível errado. DRC vem de Design Rule Check.' },
  splice: { term: 'Emenda (splice)', short: 'Ponto onde vários fios se juntam em um só, com uma luva crimpada e termo-retrátil por cima. Serve para dividir uma alimentação ou reunir terras.' },
  gauge: { term: 'Bitola (mm² e AWG)', short: 'Grossura do cobre do fio. Em mm², número maior é fio mais grosso. Em AWG é o contrário: 10 AWG é mais grosso que 20 AWG.' },
  ampacity: { term: 'Ampacidade', short: 'Corrente máxima que o fio leva sem esquentar demais. Depende da bitola, da capa e de quantos fios vão juntos no feixe.' },
  fuse: { term: 'Fusível', short: 'Peça que queima para proteger o fio. Precisa ser maior que a corrente da carga e menor que o limite do fio.' },
  relay: { term: 'Relé', short: 'Chave acionada por um eletroímã. Um comando fraco nos pinos 85 e 86 une os pinos 30 e 87, por onde passa a corrente forte.' },
  drop: { term: 'Queda de tensão', short: 'Tensão que se perde no caminho. Quanto mais longo e fino o fio, maior a perda. Até 3% costuma ser aceitável.' },
  crimp: { term: 'Crimpar', short: 'Prender o terminal ao fio esmagando-o com um alicate próprio. Um bom crimp não solta com um puxão firme e não corta nenhum filete.' },
  terminal: { term: 'Terminal', short: 'Peça de metal na ponta do fio, que entra na via do conector.' },
  seal: { term: 'Selo de fio', short: 'Anel de borracha que fecha a entrada do fio e impede a água de entrar no conector.' },
  plug: { term: 'Tampão', short: 'Tampa para a via que ficou sem fio. Sem ele, a água entra por ali.' },
  concentric: { term: 'Trança concêntrica', short: 'Forma de juntar os fios em camadas torcidas em sentidos opostos. O chicote fica redondo, fino e flexível. É técnica de competição, opcional no primeiro chicote.' },
  filler: { term: 'Fio de preenchimento (filler)', short: 'Fio sem função elétrica, colocado só para completar uma camada e manter o feixe redondo.' },
  twist: { term: 'Fator de torção', short: 'Fio torcido percorre um caminho maior. O fator 1,06 significa cortar 6% a mais.' },
  od: { term: 'Diâmetro externo (OD)', short: 'Espessura do feixe pronto, antes do revestimento. Define qual capa comprar.' },
  dr25: { term: 'DR-25', short: 'Termo-retrátil resistente a óleo e calor, usado em competição. Encolhe até a metade do diâmetro.' },
  bend: { term: 'Raio de curvatura', short: 'Curva mais fechada que o chicote deve fazer. Mais fechado que isso, os fios de fora esticam e quebram com o tempo.' },
  formboard: { term: 'Gabarito (formboard)', short: 'Desenho das medidas do chicote. Com pregos em uma tábua, ele guia a montagem.' },
  bom: { term: 'Lista de materiais (BOM)', short: 'Tudo o que você precisa comprar para montar o chicote. BOM vem de Bill of Materials.' },
  wireSide: { term: 'Lado dos fios e lado do encaixe', short: 'O mesmo conector visto por trás, onde entram os fios, ou pela frente, onde ele encaixa. Um é o espelho do outro, e trocar os lados inverte a pinagem.' },
  igniter: { term: 'Ignitor', short: 'Chave eletrônica que liga e desliga a corrente da bobina. Pode vir dentro da bobina ou em um módulo separado. Sem ele, a ECU não aguenta a bobina.' },
  highZ: { term: 'Bico de alta impedância', short: 'Bico com mais de 8 ohms entre os dois pinos, medido com o multímetro. Liga direto na maioria das ECUs.' },
  can: { term: 'Rede CAN', short: 'Dois fios trançados por onde os módulos conversam. Cada ponta da rede leva um resistor de 120 ohms.' },
  sgnd: { term: 'Terra de sensores', short: 'Terra separado, que volta direto à ECU. Misturá-lo com o terra de bobinas e motores altera a leitura dos sensores.' },
  stator: { term: 'Estator', short: 'Gerador da moto. Produz corrente alternada, que o retificador transforma em contínua para carregar a bateria.' },
  branch: { term: 'Ramo', short: 'Cada trecho do chicote por onde um grupo de fios passa junto, como o tronco ou a saída para o guidão.' },
  net: { term: 'Circuito inteiro', short: 'Todos os fios que estão ligados entre si, inclusive os que passam por emendas. Eletricamente são um ponto só.' },
  continuity: { term: 'Teste de continuidade', short: 'Com o multímetro no símbolo de som, encoste uma ponta em cada extremidade. Se apitar, há ligação entre os dois pontos.' },
  pair: { term: 'Par trançado', short: 'Dois fios torcidos um no outro. O ruído atinge os dois igualmente e se cancela. Usado em CAN e em sensores de rotação.' },
  shield: { term: 'Malha (blindagem)', short: 'Trança de metal em volta dos fios, que desvia o ruído para o terra. Vai ao terra em uma ponta só; a outra fica isolada.' },
  rings: { term: 'Anéis coloridos', short: 'Pedaços curtos de termo-retrátil colorido perto do terminal. Identificam o fio quando vários têm a mesma cor.' },
  allowance: { term: 'Sobra por ponta', short: 'Fio a mais em cada extremidade para decapar, crimpar e corrigir um erro.' },
} satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof GLOSSARY;
