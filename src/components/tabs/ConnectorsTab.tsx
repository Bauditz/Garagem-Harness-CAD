import { AlertTriangle, BadgeCheck } from 'lucide-react';
import React, { useState } from 'react';
import { CavityLayout, cavityLayout, checkCavityRows, formatCavityText, parseCavityText } from '../../catalog/cavities';
import { familyOf } from '../../catalog/families';
import { getAnalysis, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { HarnessNode } from '../../types/harness';
import { ConnectorFace } from '../ConnectorFace';
import { decimal } from '../../format';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';
import { WireSwatch, wireColorText } from '../ui/WireColor';

type Side = 'wire' | 'mating';

const SourceNote: React.FC<{ layout: CavityLayout }> = ({ layout }) => {
  if (layout.source === 'generic') {
    return (
      <p className="note warning">
        <AlertTriangle size={16} />
        <span>
          Posição não confirmada. O desenho só mostra quais fios entram, não onde. Siga os números gravados na peça e, se quiser, registre a posição certa abaixo.
        </span>
      </p>
    );
  }
  return (
    <p className="note">
      <BadgeCheck size={16} />
      <span>
        {layout.orientation}{' '}
        {layout.status === 'derived' && 'Posição lida do desenho do fabricante; confirme com os números gravados na peça. '}
        {layout.links.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
            {l.title}
          </a>
        ))}
      </span>
    </p>
  );
};

const LayoutEditor: React.FC<{ node: HarnessNode; layout: CavityLayout }> = ({ node, layout }) => {
  const updateNode = useHarnessStore((s) => s.updateNode);
  const known = (number: string) => (node.pins.some((p) => p.number === number) ? number : '');
  const initial = formatCavityText(layout.wireSide.map((row) => row.map(known)));
  const [text, setText] = useState(initial);
  const rows = parseCavityText(text);
  const problem = checkCavityRows(rows, node);
  return (
    <details className="layout-editor">
      <summary>Definir a posição dos pinos</summary>
      <p>
        Olhe o conector pelo lado dos fios e escreva os números como aparecem, uma linha por fileira. Use um ponto onde não há via.
      </p>
      <textarea rows={Math.max(2, layout.wireSide.length)} value={text} aria-label="Posição dos pinos pelo lado dos fios" onChange={(e) => setText(e.target.value)} />
      {problem && text !== initial && <p className="field-error">{problem}</p>}
      <div className="button-row">
        <button className="btn small primary" disabled={problem !== null} onClick={() => updateNode(node.id, { cavityRows: rows })}>
          Usar esta posição
        </button>
        {node.cavityRows && (
          <button className="btn small" onClick={() => updateNode(node.id, { cavityRows: undefined })}>
            Voltar ao original
          </button>
        )}
      </div>
    </details>
  );
};

export const ConnectorsTab: React.FC = () => {
  const project = useProject();
  const selection = useUiStore((s) => s.selection);
  const { rows } = getAnalysis(project);
  const nodes = project.nodes.filter((n) => n.kind !== 'splice' && n.pins.length > 1);
  const [chosen, setChosen] = useState(selection?.kind === 'node' ? selection.id : '');
  const [side, setSide] = useState<Side>('wire');
  const node = nodes.find((n) => n.id === chosen) ?? nodes[0];

  const intro = 'Veja cada conector de frente antes de encaixar os terminais. Escolha o lado que está na sua mão.';
  if (!node) {
    return (
      <Page title="Conectores de frente" intro={intro}>
        <EmptyState title="Nenhum conector no projeto" text="Coloque uma peça no esquemático para vê-la aqui." />
      </Page>
    );
  }

  const layout = cavityLayout(node);
  const family = familyOf(node);
  const ends = rows.flatMap((row) => [
    { row, end: row.from, other: row.to },
    { row, end: row.to, other: row.from },
  ]);
  const endsAt = (pinId: string) => ends.filter((e) => e.end.node?.id === node.id && e.end.pin?.id === pinId);

  return (
    <Page title={<>Conectores de frente <HelpTip term="wireSide" /></>} intro={intro}>
      <div className="connector-picker">
        <label>
          Conector
          <select value={node.id} onChange={(e) => setChosen(e.target.value)}>
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.code}, {n.name}
              </option>
            ))}
          </select>
        </label>
        <div className="segmented large" role="group" aria-label="Lado do conector">
          <button aria-pressed={side === 'wire'} onClick={() => setSide('wire')}>
            Lado dos fios
          </button>
          <button aria-pressed={side === 'mating'} onClick={() => setSide('mating')}>
            Lado do encaixe
          </button>
        </div>
      </div>

      <div className="connector-view">
        <section className="card">
          <ConnectorFace
            node={node}
            rows={side === 'wire' ? layout.wireSide : layout.matingSide}
            latch={layout.source === 'manufacturer' && node.kind !== 'relay'}
            wireAt={(pinId) => endsAt(pinId)[0]?.row.wire}
            title={`${node.code} pelo ${side === 'wire' ? 'lado dos fios' : 'lado do encaixe'}`}
          />
          <p className="face-caption">
            {side === 'wire' ? 'Você está olhando por trás, por onde os fios entram.' : 'Você está olhando a boca do conector, onde ele encaixa no par.'}
          </p>
          <SourceNote layout={layout} />
          <LayoutEditor key={node.id + node.pins.length + String(Boolean(node.cavityRows))} node={node} layout={layout} />
        </section>

        <section className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pino</th>
                <th>Função</th>
                <th>Fio</th>
                <th>Vai para</th>
              </tr>
            </thead>
            <tbody>
              {node.pins.map((pin) => {
                const connected = endsAt(pin.id);
                return (
                  <tr key={pin.id}>
                    <td><strong>{pin.number}</strong></td>
                    <td>{pin.label}</td>
                    <td>
                      {connected.length === 0 ? (
                        <span className="muted">{family?.data?.cavityPlug ? 'Vazio: use tampão' : 'Vazio'}</span>
                      ) : (
                        connected.map(({ row: { wire } }, i) => (
                          <span key={wire.id + i} className="swatch-row">
                            <WireSwatch wire={wire} /> {wireColorText(wire)}, {decimal(wire.gaugeMm2, 2)} mm²
                          </span>
                        ))
                      )}
                    </td>
                    <td>{connected.map((e) => e.other.ref).join(', ')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
      {family && (
        <p className="footnote">
          {family.id}: {family.sealNote}. Ferramenta: {family.crimpTool}.
          {family.data?.maxContactA ? ` Até ${decimal(family.data.maxContactA)} A por via.` : ''}
        </p>
      )}
    </Page>
  );
};
