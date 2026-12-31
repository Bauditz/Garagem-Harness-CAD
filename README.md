# GaragemHarness CAD

Aplicativo para projetar e montar chicotes elétricos de motos e carros. Uso particular, sem fins lucrativos. Vira um único arquivo HTML que funciona sem internet.

## Usar

Abra `dist/index.html` com duplo clique. Os projetos ficam guardados no navegador, então baixe um backup de vez em quando.

## Desenvolver

Precisa do Node.js 20 ou mais novo.

```bash
npm install
npm run dev        # abre com atualização automática
npm test           # testes dos cálculos, da conferência e dos dados salvos
npm run typecheck
npm run build      # gera dist/index.html (build:offline faz o mesmo)
npm run build:pwa  # gera dist-pwa/, para instalar em tablet ou celular
```

### Instalar em tablet ou celular

A pasta `dist-pwa/` precisa estar em um endereço https. Copie o conteúdo dela para uma hospedagem de páginas, abra o endereço no aparelho e escolha "Adicionar à tela inicial". Depois da primeira vez, abre sem internet. Os projetos ficam em cada aparelho: leve-os de um para outro pelo Backup.

## Onde fica cada coisa

| Pasta | O que tem |
| --- | --- |
| `src/engine/` | Cálculos e regras em funções puras, sem tela. `drc.ts` tem as regras da Conferência. |
| `src/catalog/` | Dados: peças, famílias de conector, cores, exemplos. `verified.ts` traz os dados conferidos com fontes. |
| `src/learn/` | Aula guiada, glossário e lições. |
| `src/store/` | Projetos, desfazer, salvamento e preferências. `derived.ts` calcula tudo o que sai do projeto. |
| `src/components/` | Telas. `navigation.ts` define o menu. |
| `tests/` | Testes, com um projeto real salvo pela v2.0.0. |

## Mudanças comuns

- **Nova peça:** acrescente em `src/catalog/templates/`. Ela aparece sozinha na biblioteca.
- **Nova ECU:** `speeduino.ts`, na mesma pasta, é o modelo: `source` (manual), `notes` (cuidados), `face` (posição das vias) e, em cada pino, `maxA`, `signalOnly` e `out5V`, que a Conferência usa. Só entra pinagem com fonte.
- **Novo circuito pronto:** `src/catalog/circuits.ts`. Os testes exigem que ele passe na Conferência sem avisos.
- **Nova chave ou botão:** a peça ganha `controls` em `src/catalog/templates/`, e o simulador já a reconhece.
- **Nova família de conector:** `src/catalog/verified.ts` para dados com fonte, `families.ts` para o restante.
- **Nova regra de conferência:** uma função em `src/engine/drc.ts`, com título, motivo e como resolver.
- **Nova tela:** crie em `components/tabs/`, registre em `App.tsx` e em `navigation.ts`.
- **Novo campo no projeto:** `src/types/harness.ts`, com valor padrão em `normalizeProject` (`engine/project.ts`), para projetos antigos continuarem abrindo.

Todo número calculado a partir do projeto passa por `getAnalysis`, `getIssues`, `getBom` ou `getTestPlan`. Não recalcule dentro das telas.

As novidades de cada versão ficam em `docs/garagem-harness-cad-changelog.md`. Mantenha as versões anteriores, marcadas como Legado.
