export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  intro: string;
  steps: string[];
  mistakes: string[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'relay',
    title: 'Farol auxiliar com relé',
    minutes: 5,
    intro: 'O circuito mais útil para aprender: tem fonte, proteção, comando, carga e retorno.',
    steps: [
      'Positivo da bateria vai ao fusível, o mais perto possível da bateria.',
      'Do fusível, a força vai ao pino 30 do relé. O pino 87 leva ao farol.',
      'O botão liga o pino 86. O pino 85 vai ao terra.',
      'Botão ligado: a bobina puxa o contato, 30 e 87 se unem e o farol acende.',
    ],
    mistakes: ['Passar a corrente do farol pelo botão.', 'Esquecer o terra do pino 85.', 'Pôr o fusível longe da bateria.'],
  },
  {
    id: 'wire',
    title: 'Como escolher o fio',
    minutes: 4,
    intro: 'Três perguntas definem a bitola: quanta corrente, qual distância e qual fusível.',
    steps: [
      'Descubra a corrente: potência ÷ tensão. Um farol de 55 W em 13,8 V puxa perto de 4 A.',
      'Some 25% de folga e escolha o fusível logo acima.',
      'Escolha um fio cujo limite seja maior que o fusível.',
      'Se o trecho for longo, confira a queda de tensão e suba a bitola se passar de 3%.',
    ],
    mistakes: ['Aumentar o fusível que vive queimando sem procurar a causa.', 'Usar fio fino no terra e grosso no positivo: a corrente é a mesma nos dois.'],
  },
  {
    id: 'ecu',
    title: 'Ligar uma injeção programável',
    minutes: 6,
    intro: 'Toda ECU repete a mesma receita: alimentação limpa, sensores de um lado e saídas do outro. O exemplo com Speeduino mostra um motor de 4 cilindros inteiro.',
    steps: [
      'Alimentação: bateria, fusível e relé principal. O mesmo relé alimenta a ECU, os bicos e a bobina.',
      'Bicos: +12 V de um lado, saída da ECU do outro. A ECU fecha o terra para abrir o bico.',
      'Ignição: a ECU só manda o sinal. Quem liga a bobina é o ignitor, dentro dela ou em um módulo.',
      'Sensores: +5 V e terra saem da própria ECU. O terra deles não encosta no chassi.',
      'Bomba e ventoinha: a ECU comanda um relé, e o relé alimenta a carga.',
      'Rotação: use cabo com malha e passe longe dos cabos de vela e do alternador.',
    ],
    mistakes: ['Ligar bobina comum direto na saída de ignição.', 'Pôr 12 V na saída de 5 V dos sensores.', 'Aterrar os sensores no bloco do motor.', 'Ligar a bomba direto na ECU.'],
  },
  {
    id: 'read',
    title: 'Ler o esquema de uma moto',
    minutes: 6,
    intro: 'Um esquema completo assusta. Leia um circuito por vez e ignore o resto.',
    steps: [
      'Carga: estator, retificador, bateria. O estator gera corrente alternada, e o retificador converte.',
      'Ignição: chave, módulo CDI ou TCI, bobina e o sensor que marca a posição do motor.',
      'Partida: botão, relé de partida e motor de arranque.',
      'Iluminação: fusível, chave de luz, farol, lanterna e setas.',
      'No esquemático do app, clique em um fio para acender o circuito inteiro dele.',
    ],
    mistakes: ['Confiar só na cor do fio: motos usadas quase sempre já foram mexidas.', 'Confundir a massa do sensor com a massa do chassi.'],
  },
  {
    id: 'build',
    title: 'Montar na bancada',
    minutes: 6,
    intro: 'A ordem importa: quem monta o conector antes de vestir o selo desmonta tudo de novo.',
    steps: [
      'Corte pela Lista de corte, que já soma a sobra das pontas.',
      'Etiquete as duas pontas assim que cortar.',
      'Se o conector usa selo por fio, passe o selo antes de crimpar.',
      'Decape só o necessário, crimpe com o alicate do terminal e puxe com firmeza para testar.',
      'Encaixe o terminal na via olhando o conector pelo lado dos fios, até ouvir o clique.',
      'Vista o termo-retrátil antes de colocar o segundo conector.',
    ],
    mistakes: ['Usar alicate universal para crimpar.', 'Olhar a pinagem pelo lado errado do conector.', 'Deixar via vazia sem tampão.'],
  },
  {
    id: 'test',
    title: 'Testar antes de ligar',
    minutes: 5,
    intro: 'Quinze minutos de multímetro evitam queimar um módulo caro.',
    steps: [
      'Bateria desligada, fusíveis e relés fora do lugar, módulos e lâmpadas desconectados.',
      'Siga o Teste com multímetro: primeiro o que deve apitar, depois o que não pode apitar.',
      'Ligue a bateria só com um fusível pequeno e os módulos ainda desconectados. Meça 12 V onde deve haver.',
      'Conecte os módulos um a um.',
    ],
    mistakes: ['Medir continuidade com a bateria ligada: pode danificar o multímetro.', 'Testar com as lâmpadas no lugar: elas apitam e parecem curto.'],
  },
];
