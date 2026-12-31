# GaragemHarness CAD — Diretrizes e Notas de Versão (Changelog)

## Diretrizes Permanentes do Projeto

* **Registro obrigatório de versões:** Toda atualização de versão deve ser registrada neste arquivo `.md`, detalhando todas as novidades e alterações, mantendo todas as versões anteriores preservadas e marcadas como **Legado**.
* **Sincronização nas fontes:** Este arquivo `.md` deve permanecer sempre anexado e atualizado nas fontes do caderno **Wiring** a cada nova versão lançada.
* **Natureza do projeto:** Aplicativo de uso particular, hobbysta e sem fins lucrativos, priorizando praticidade, autonomia e funcionamento offline na garagem.
* **Objetivo técnico:** Construir a ferramenta mais completa possível para elétrica automotiva (carros e motocicletas), esquemas elétricos e planejamento de trança concêntrica.
* **Experiência de uso (UX/UI):** Prezar sempre por uma interface amigável (*user-friendly*), visualmente bonita, limpa e intuitiva em todas as telas e recursos.

---

## v2.3.0 — Atual (2026-12-31)

### Novidades
* **Placas Speeduino na biblioteca:** v0.4 (v0.4.3 e v0.4.4), v0.3, Dropbear (V1 e V2), UA4C e NO2C. A pinagem vem do manual oficial ou do projeto da própria placa. Dropbear e UA4C têm dois conectores, e cada um é uma peça.
* **Vista de frente das placas:** v0.4, Dropbear, UA4C e NO2C mostram a posição real de cada pino.
* **Antes de ligar:** ao clicar em uma placa, o app mostra os cuidados dela, como jumpers do sensor de rotação e tipo de bobina, com o link do manual.
* **Sensores e bicos:** nova categoria com bico injetor, bobina com ignitor, sensores de temperatura, borboleta, Hall, indutivo e MAP.
* **Exemplo com Speeduino:** motor de 4 cilindros completo, com relé principal, bicos, bobina, sensores e bomba. Abre pelo Início ou em Projetos.
* **Aula "Ligar uma injeção programável"** e dois termos novos no glossário.

### Melhorias
* A Conferência avisa quando um pino da ECU recebe corrente demais, quando uma saída de ignição alimenta uma carga e quando chega 12 V na saída de 5 V. O aviso de 5 V também vale para a FT450.
* Um fio novo ligado a um pino com limite conhecido já nasce com a corrente dentro dele.

### Limites conhecidos
* A "Speeduino Mini Pro 24 pinos" e outras montagens de vendedores ficaram de fora: a pinagem delas não foi encontrada em fonte confiável. Dá para cadastrá-las em Minhas peças com o manual do vendedor.
* Na v0.4 e na v0.3, o manual não traz a corrente máxima das saídas de bico. O app não inventa esse valor e não avisa sobre ele. Na UA4C e na NO2C, isso vale também para as saídas de relé e solenoide.
* O simulador não simula a ECU: o relé da bomba do exemplo fica desligado.

---

## v2.2.0 — [Legado] (2026-12-30)

### Novidades
* **Circuitos prontos:** farol com relé, bomba com fusível, buzina, setas e comando da partida. A pessoa informa a potência e o comprimento; o app escolhe fusível e bitolas e reaproveita a bateria e o terra do desenho.
* **Ligar a chave:** simulador que mostra o caminho do positivo e do terra, arma relés e acende as cargas. Também encosta um fio no chassi para mostrar o fusível queimando, ou o fio derretendo quando não há fusível.
* **Imprimir tudo:** um caderno com esquema, lista de corte, materiais, conectores e pinos, medidas, etiquetas e teste. Dá para imprimir ou salvar em PDF.
* **Gabarito em tamanho real:** o chicote em escala 1:1, em folhas A4 que se juntam, com régua de 100 mm para conferir a impressora. Cada ramo tem ponto de saída e ângulo ajustáveis.
* **Importar do Excel:** lista de fios ou pinagem de uma peça, com prévia linha a linha. Aceita mm², AWG, nomes e siglas de cor, e cria as peças que faltam.
* **Esquemático no toque:** arrastar a peça com o dedo, aproximar com pinça e mover a tela, em uma área de desenho maior.
* **Minhas peças:** guarda conectores e módulos próprios, com foto, para usar em outros projetos. Entram no backup.
* **Cabos especiais:** par trançado, malha com escolha da ponta aterrada e até 5 anéis coloridos por fio. A Conferência avisa quando a malha está solta ou aterrada nas duas pontas.
* **Versões guardadas:** guarda até 20 versões do projeto, mostra quais fios, pinos e fusíveis mudaram e permite voltar.
* **Instalação em tablet e celular:** preparada em `npm run build:pwa`. Só funciona depois que a pasta for publicada em um endereço https. O app não foi publicado em nenhum lugar.

### Melhorias
* O fusível que protege cada fio agora é encontrado também depois de botões, chaves e do relé de seta.
* O aviso com Desfazer some quando outra alteração acontece, para nunca desfazer a coisa errada.

### Limites conhecidos
* O simulador mostra o que liga e o que queima. Não calcula tensão, não simula a ECU nem o CDI e considera o motor desligado.
* Os cabos grossos do motor de partida ficam fora do chicote: o app não os dimensiona.

---

## v2.1.0 — [Legado] (2026-12-30)

### Para quem está começando
* **Aula guiada:** monta um farol auxiliar com bateria, fusível, relé, botão e terra em 16 passos. O app destaca os pinos e explica o motivo de cada ligação.
* **Modo Iniciante e Modo Completo:** o Iniciante mostra o caminho em quatro etapas (Desenhar, Conferir, Comprar, Montar). Projetos da v2.0.0 abrem no Completo.
* **Glossário:** botão "?" ao lado dos termos técnicos, mais cinco aulas curtas na tela Aprender.
* **Conferência que ensina:** cada aviso diz o que está errado, por que importa e como resolver. Vários se corrigem com um clique, e o app leva até a peça ou o fio.

### Novidades
* **Conectores de frente:** vista pelo lado dos fios ou do encaixe, com a cor do fio em cada via. Avisa quando a posição não foi confirmada pelo fabricante e permite registrar a posição lida na peça.
* **Teste com multímetro:** lista do que deve e do que não pode apitar antes de ligar a bateria.
* **Circuito inteiro aceso:** clicar em um fio acende tudo que está ligado a ele, inclusive através de emendas.
* **Materiais completos:** terminais, selos, tampões, travas e fusíveis entram na lista. Preços podem ser editados.
* **Edição completa:** peças, pinos, fusíveis, fios, ramos e sobra de corte. Tabela de fios com criação por lista.
* **Desenho em SVG**, relé de 4 pinos e conectores HM090, que a documentação anterior citava sem existirem.
* **Proteção dos projetos:** aviso quando o navegador não consegue salvar, quando há outra aba aberta e quando faz mais de 7 dias sem backup. Backup de todos os projetos em um arquivo.
* **Tablet e celular:** as telas se ajustam. Gestos de pinça no esquemático ainda não fazem parte desta versão.

### Correções de segurança elétrica
* O app aceitava fusível maior do que o fio aguenta, e indicava 30 A para cargas de 100 A. Agora avisa ou diz que não há solução.
* Quando nenhuma bitola atendia à queda de tensão, a calculadora indicava 10 mm² sem avisar.
* As correntes máximas eram altas demais para fio dentro de um chicote. A tabela foi refeita com fontes.
* Pinagem da FuelTech FT450: o +12 V estava no pino 25; o correto é o 13. Os pinos 17 a 19 aparecem como não confirmados.
* A peça 6189-0133 é da família HW090, não MT090. Terminais macho e fêmea agora têm códigos separados.
* O cálculo da corrente de cada fio do estator trifásico estava errado, e o kit de carga era sempre trifásico e sem os fios da bateria.

### Outras correções
* Fios sobrepostos no corte da trança e preenchimento em excesso.
* Gabarito que cortava ramos e peças que ficavam fora da tela.
* Desfazer que não voltava arrastes e corrompia o Refazer; cada letra digitada contava como uma alteração.
* Campos numéricos que trocavam o valor durante a digitação.
* Preço errado para bitolas como 4 mm² e para conduíte e fita. CSV de corte com sobra fixa de 45 mm.
* Códigos repetidos depois de apagar uma peça; fio preto invisível no fundo escuro.
* Falta de espaço, dados danificados e arquivo inválido passavam sem aviso e podiam apagar projetos.
* O comando `build:offline` não funcionava no Windows.

### Código
* Regras de cálculo, catálogo, conteúdo das aulas, dados salvos e telas ficam em módulos separados. Testes automáticos cobrem os cálculos, a conferência e a abertura de projetos da v2.0.0.

### O que ainda precisa ser conferido
* As correntes de TXL e PVC em 0,35 e 0,5 mm² são provisórias e conservadoras.
* A numeração das vias dos conectores Sumitomo e as pinagens de InjePro e Pandoo são exemplos: confira na peça e no manual do módulo.

---

## v2.0.0 — [Legado] (2026-12-29)

### Virada de Arquitetura: React 18 + Vite + TypeScript Modular
* **Separação completa entre Motor de Engenharia e Interface:**
  * `src/engine/`: cálculos puros em TypeScript (`electrical.ts`, `concentric.ts`, `drc.ts`, `exporters.ts`), desacoplados da UI e prontos para evolução contínua (como simulador de circuito e novas normas).
  * `src/catalog/`: bibliotecas expansíveis de conectores (`Deutsch DT/DTM`, `Sumitomo MT090/HM090`, `AMP Superseal`, `Relés DIN`, `Caixa de Fusíveis`, `Emendas 1:N`), presets de **Moto** e presets de **ECU** (`FuelTech`, `InjePro`, `Pandoo`).
  * `src/store/`: gerenciamento centralizado via **Zustand** com **Auto-Save (`localStorage`)**, **Múltiplos Projetos**, pilha de **Desfazer/Refazer (`Ctrl+Z` / `Ctrl+Y`)** e **Net Highlight** sincronizado em tempo real.
  * `src/components/`: 8 módulos de tela independentes (`Esquemático`, `Conexões De-Para`, `Calculadora & Motos`, `Trança HPA & DR-25`, `Lista de Corte`, `Formboard & Etiquetas`, `BOM & Orçamento` e `Modo Bancada`).
* **Build 100% Offline preservado (`vite-plugin-singlefile`):** comando `npm run build:offline` empacota todo o projeto React/TypeScript em um único arquivo `dist/index.html` autossuficiente para rodar sem internet na garagem.
* **Validação de Cavidades & DRC Aprimorado:** alerta dedicado de separação entre **Terra de Potência** e **Terra de Sensores**, checagem de ampacidade por bitola, pinos duplicados e visualização das cavidades dos conectores.

---

## v1.2.0 — [Legado] (2026-12-29)

### Novidades (Foco em Fabricação Física, Biblioteca & Bancada)
* **Trança Concêntrica Avançada (HPA) & Dimensionamento de Revestimentos:** seção transversal com cores/listras reais, sentido de torção alternado (CW/CCW), fator de torção por camada na Lista de Corte, Raio Mínimo de Curvatura (IPC/WHMA-A-620), peso estimado (g) e recomendação automática de Raychem DR-25 (faixa ideal de recuperação de 20% a 80%) e malhas.
* **Formboard & Etiquetas Imprimíveis:** diagrama de ramos com medidas e folha A4 de etiquetas (*wrap-around*, termo-retrátil ou bandeirinha) com impressão limpa (`@media print`).
* **Elétrica Real & Biblioteca Expandida:** emendas (*Splices* 1-para-N), relés automotivos 4/5 pinos DIN, caixa de fusíveis, presets de Moto (Punhos, CDI, Ignição, Relé de Partida, Painel) e presets de ECU (**FuelTech**, **InjePro**, **Pandoo**).
* **Modo Bancada, Auto-Save, `Ctrl+Z`, Net Highlight e Orçamento em R$ na BOM.**

---

## v1.1.0 — [Legado] (2026-12-29)

### Novidades
* **Seleção de Tipo de Veículo no Projeto:** alternância entre **Motocicleta** e **Carro / Motorsport** com projetos de exemplo dedicados.
* **Calculadora Elétrica & Motos:** dimensionamento simultâneo em **mm² e AWG**, regra de ouro do fusível, alerta de relé e módulo **Estator + Retificador/Regulador** com inserção automática no esquemático.
* **Seletor Livre de Cores (*Color Picker*):** escolha livre de cor base e listra com cores favoritas da garagem.
* **Visualizador de Notas de Versão no App** com download do `garagem-harness-cad-changelog.md`.

---

## v1.0.0 — [Legado] (2026-12-29)

### Lançamento Inicial
* **Arquitetura Offline:** arquivo HTML único em HTML, CSS e JS puros.
* **5 Abas Sincronizadas:** Esquemático & Layout (com DRC), Conexões (De-Para), Trança Concêntrica (HPA), Lista de Corte e BOM & Ferramentas, além de exportação em JSON, SVG e CSV.
