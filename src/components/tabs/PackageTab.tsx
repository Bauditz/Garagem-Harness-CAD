import { Printer, TriangleAlert } from 'lucide-react';
import React, { useState } from 'react';
import { cavityLayout } from '../../catalog/cavities';
import { TestStep } from '../../engine/testPlan';
import { contentBox } from '../../engine/schematicLayout';
import { decimal, money, plural } from '../../format';
import { getAnalysis, getBom, getIssues, getTestPlan, useProject } from '../../store/derived';
import { useUiStore } from '../../store/useUiStore';
import { ConnectorFace } from '../ConnectorFace';
import { SchematicCanvas } from '../schematic/SchematicCanvas';
import { EmptyState, Page } from '../ui/Page';
import { WireRings, WireSwatch, cableText, wireColorText } from '../ui/WireColor';
import { FormboardDrawing, LabelSheet } from './FormboardTab';

const NONE: ReadonlySet<string> = new Set();
const ignore = () => undefined;

const Schematic: React.FC = () => {
  const project = useProject();
  return (
    <SchematicCanvas
      paper
      project={project}
      zoom={1}
      crop={contentBox(project)}
      selection={null}
      litWires={null}
      problemIds={NONE}
      pendingPin={null}
      hintPins={NONE}
      onSelect={ignore}
      onPin={ignore}
    />
  );
};

const CutList: React.FC = () => (
  <table>
    <thead>
      <tr>
        <th>Feito</th><th>Etiqueta</th><th>Cor</th><th>Bitola</th><th>De → Para</th><th>Ramo</th><th className="right">Cortar com</th>
      </tr>
    </thead>
    <tbody>
      {getAnalysis(useProject()).rows.map((r) => (
        <tr key={r.wire.id}>
          <td><span className="paper-box" /></td>
          <td>
            <strong>{r.wire.label}</strong> <WireRings wire={r.wire} />
            {cableText(r.wire) && <small className="detail">{cableText(r.wire)}</small>}
          </td>
          <td><span className="swatch-row"><WireSwatch wire={r.wire} /> {wireColorText(r.wire)}</span></td>
          <td>{decimal(r.wire.gaugeMm2, 2)} mm²</td>
          <td>{r.from.ref} → {r.to.ref}</td>
          <td>{r.branch?.name ?? 'Sem ramo'}</td>
          <td className="right"><strong>{r.cutMm} mm</strong></td>
        </tr>
      ))}
    </tbody>
  </table>
);

const Materials: React.FC = () => {
  const bom = getBom(useProject());
  return (
    <>
      <table>
        <thead>
          <tr><th>Comprado</th><th>Item</th><th>Quantidade</th><th className="right">Subtotal</th></tr>
        </thead>
        <tbody>
          {bom.rows.map((r) => (
            <tr key={r.key}>
              <td><span className="paper-box" /></td>
              <td>{r.description}{r.detail && <small className="detail">{r.detail}</small>}</td>
              <td>{decimal(r.qty, 2)} {r.unit}</td>
              <td className="right">{r.unitPrice === null ? 'Sem preço' : money(r.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Total dos itens com preço: <strong>{money(bom.total)}</strong>
        {bom.missingPrices > 0 && `, sem contar ${plural(bom.missingPrices, 'item', 'itens')} sem preço`}.
      </p>
      <p><strong>Ferramentas:</strong> {bom.tools.join('; ')}.</p>
    </>
  );
};

const Pinouts: React.FC = () => {
  const project = useProject();
  const { rows } = getAnalysis(project);
  const nodes = project.nodes.filter((n) => n.kind !== 'splice' && n.pins.length > 1);
  return (
    <div className="pinouts">
      {nodes.map((node) => {
        const layout = cavityLayout(node);
        const at = (pinId: string) =>
          rows.flatMap((r) => [
            ...(r.from.node?.id === node.id && r.from.pin?.id === pinId ? [{ wire: r.wire, other: r.to.ref }] : []),
            ...(r.to.node?.id === node.id && r.to.pin?.id === pinId ? [{ wire: r.wire, other: r.from.ref }] : []),
          ]);
        return (
          <article key={node.id} className="pinout">
            <h3>{node.code}, {node.name}</h3>
            <div className="pinout-body">
              <div className="pinout-face">
                <ConnectorFace paper node={node} rows={layout.wireSide} latch={layout.source === 'manufacturer' && node.kind !== 'relay'} wireAt={(id) => at(id)[0]?.wire} title={`${node.code} pelo lado dos fios`} />
                <small>{layout.source === 'generic' ? 'Posição não confirmada: siga os números da peça' : 'Visto pelo lado dos fios'}</small>
              </div>
              <table>
                <tbody>
                  {node.pins.map((pin) => {
                    const ends = at(pin.id);
                    return (
                      <tr key={pin.id}>
                        <td><strong>{pin.number}</strong></td>
                        <td>{pin.label}{pin.fuseA && <strong> {decimal(pin.fuseA)} A</strong>}</td>
                        <td>
                          {ends.map((e, i) => (
                            <span key={i} className="swatch-row"><WireSwatch wire={e.wire} /> {e.wire.label}</span>
                          ))}
                        </td>
                        <td>{ends.map((e) => e.other).join(', ')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </article>
        );
      })}
    </div>
  );
};

const TestRows: React.FC<{ title: string; steps: TestStep[] }> = ({ title, steps }) => (
  <>
    <h3>{title}</h3>
    <ul className="paper-tests">
      {steps.map((s) => (
        <li key={s.key}><span className="paper-box" /> <strong>{s.a}</strong> e <strong>{s.b}</strong><small>{s.note}</small></li>
      ))}
    </ul>
  </>
);

const Tests: React.FC = () => {
  const plan = getTestPlan(useProject());
  return (
    <>
      <p>Antes de medir: bateria desligada, fusíveis e relés fora, módulos, estator, lâmpadas e motores desconectados.</p>
      <TestRows title="Deve apitar" steps={plan.mustBeep} />
      <TestRows title="Não pode apitar" steps={plan.mustNotBeep} />
    </>
  );
};

const SECTIONS: Array<{ id: string; title: string; wide?: boolean; Body: React.FC }> = [
  { id: 'schematic', title: 'Esquema', wide: true, Body: Schematic },
  { id: 'cut', title: 'Lista de corte', Body: CutList },
  { id: 'bom', title: 'Materiais', Body: Materials },
  { id: 'pins', title: 'Conectores e pinos', Body: Pinouts },
  { id: 'board', title: 'Medidas dos ramos', Body: () => <FormboardDrawing branches={getAnalysis(useProject()).branches} /> },
  { id: 'labels', title: 'Etiquetas', Body: () => <LabelSheet rows={getAnalysis(useProject()).rows} /> },
  { id: 'test', title: 'Teste com multímetro', Body: Tests },
];

export const PackageTab: React.FC = () => {
  const project = useProject();
  const setTab = useUiStore((s) => s.setTab);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const errors = getIssues(project).filter((i) => i.severity === 'error').length;
  const chosen = SECTIONS.filter((s) => !skipped.has(s.id));

  if (project.wires.length === 0) {
    return (
      <Page title="Imprimir tudo" intro="Um caderno com tudo o que você precisa na bancada.">
        <EmptyState title="Ainda não há o que imprimir" text="O caderno se monta sozinho quando o desenho tiver fios." />
      </Page>
    );
  }
  return (
    <Page
      title="Imprimir tudo"
      intro="Um caderno com tudo o que você precisa na bancada. Para guardar em PDF, escolha “Salvar como PDF” na janela de impressão."
      actions={
        <button className="btn primary" disabled={chosen.length === 0} onClick={() => window.print()}>
          <Printer size={16} /> Imprimir ou salvar PDF
        </button>
      }
    >
      <div className="chips no-print">
        {SECTIONS.map((s) => (
          <label key={s.id} className="checkbox chip-check">
            <input
              type="checkbox"
              checked={!skipped.has(s.id)}
              onChange={(e) => {
                const next = new Set(skipped);
                if (e.target.checked) next.delete(s.id);
                else next.add(s.id);
                setSkipped(next);
              }}
            />
            {s.title}
          </label>
        ))}
      </div>
      {errors > 0 && (
        <p className="note error">
          <TriangleAlert size={17} />
          <span>
            A Conferência tem {plural(errors, 'erro', 'erros')} sem resolver. Não monte a partir deste caderno antes de corrigir.{' '}
            <button className="btn small no-print" onClick={() => setTab('check')}>Abrir a Conferência</button>
          </span>
        </p>
      )}
      {chosen.map(({ id, title, wide, Body }) => (
        <section key={id} className={`paper package-section ${wide ? 'landscape-page' : ''}`}>
          <h2>{title}</h2>
          <p className="paper-meta">{project.name}, {new Date(project.updatedAt).toLocaleDateString('pt-BR')}</p>
          <Body />
        </section>
      ))}
    </Page>
  );
};
