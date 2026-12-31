import { Flame, KeyRound, Lightbulb, LightbulbOff, RotateCcw, TriangleAlert, Zap } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { templateOf } from '../../catalog';
import { SimEvent, SimState, controlKey, simulate } from '../../engine/simulate';
import { decimal } from '../../format';
import { useProject } from '../../store/derived';
import { useUiStore } from '../../store/useUiStore';
import { SchematicCanvas } from '../schematic/SchematicCanvas';
import { ZoomButtons } from '../schematic/ZoomButtons';
import { useCanvasView } from '../schematic/useCanvasView';
import { EmptyState, Page } from '../ui/Page';

const IDLE: SimState = { positions: {}, blown: [], shorted: [] };
const NONE: ReadonlySet<string> = new Set();

const REASON = {
  on: 'Funcionando',
  no_power: 'Desligado: o positivo não chega',
  no_ground: 'Tem positivo, mas falta o terra',
};

function describe(event: SimEvent): string {
  return event.cause === 'short'
    ? `O fusível ${event.fuse}, de ${decimal(event.fuseA)} A, queimou por causa de um curto. O fio foi protegido.`
    : `O fusível ${event.fuse}, de ${decimal(event.fuseA)} A, queima: as cargas somam ${decimal(event.currentA ?? 0)} A.`;
}

export const SimulateTab: React.FC = () => {
  const project = useProject();
  const setTab = useUiStore((s) => s.setTab);
  const [state, setState] = useState<SimState>(IDLE);
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [wireId, setWireId] = useState('');
  const view = useCanvasView();
  const result = useMemo(() => simulate(project, state), [project, state]);

  /** Fusível queimado continua queimado até a pessoa trocar, como na vida real. */
  const change = (next: SimState) => {
    const after = simulate(project, next);
    if (after.events.length > 0) setEvents(after.events);
    setState({ ...next, blown: after.blown });
  };
  const setPosition = (key: string, index: number) =>
    change({ ...state, positions: { ...state.positions, [key]: index } });

  const controls = project.nodes.flatMap((node) =>
    (templateOf(node)?.controls ?? []).map((control) => ({ node, control, key: controlKey(node.id, control.id) }))
  );
  const energy = useMemo(
    () => ({
      hot: result.hotWires,
      ground: result.groundWires,
      burning: new Set(result.burning),
      active: new Set([...result.relaysOn, ...result.loads.filter((l) => l.on).map((l) => l.node.id)]),
    }),
    [result]
  );

  if (project.wires.length === 0 || !result.hasBattery) {
    return (
      <Page title="Ligar a chave" intro="Veja a energia passar pelos fios antes de montar.">
        <EmptyState
          title={project.wires.length === 0 ? 'Ainda não há circuito para ligar' : 'Falta a bateria no desenho'}
          text="O simulador segue a energia da bateria até cada carga."
        >
          <button className="btn primary" onClick={() => setTab('schematic')}>
            Ir para o esquemático
          </button>
        </EmptyState>
      </Page>
    );
  }

  const wireLabel = (id: string) => project.wires.find((w) => w.id === id)?.label ?? '';
  const relays = project.nodes.filter((n) => n.kind === 'relay');

  return (
    <div className="simulator">
      <aside className="sim-panel" aria-label="Controles do simulador">
        <h1>Ligar a chave</h1>
        <p className="muted">Acione os controles e siga a energia no desenho.</p>

        {result.burning.length > 0 && (
          <p className="note error" role="alert">
            <Flame size={17} />
            <span>
              Curto sem fusível no caminho. Na vida real, estes fios derretem: {result.burning.map(wireLabel).join(', ')}.
            </span>
          </p>
        )}
        {result.buzzing && (
          <p className="note warning" role="alert">
            <TriangleAlert size={17} />
            <span>Um relé corta a própria alimentação ao armar. Ele ficaria batendo sem parar.</span>
          </p>
        )}
        {state.blown.length > 0 && (
          <div className="note error" role="alert">
            <Zap size={17} />
            <span>
              {events.map((e, i) => (
                <span key={i} className="line">{describe(e)}</span>
              ))}
              <button className="btn small" onClick={() => { setEvents([]); change({ ...state, blown: [] }); }}>
                Trocar o fusível
              </button>
            </span>
          </div>
        )}

        <section>
          <h2><KeyRound size={16} /> Controles</h2>
          {controls.length === 0 && (
            <p className="muted">Nenhuma chave ou botão no projeto. O que está ligado direto na bateria já aparece aceso.</p>
          )}
          {controls.map(({ node, control, key }) => (
            <div key={key} className="sim-control">
              <span>
                <strong>{node.name}</strong> {node.code}
                {templateOf(node)!.controls!.length > 1 && `, ${control.label}`}
              </span>
              <div className="segmented" role="group" aria-label={`${node.name}, ${control.label}`}>
                {control.positions.map((p, i) => (
                  <button key={p.label} aria-pressed={(state.positions[key] ?? 0) === i} onClick={() => setPosition(key, i)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section>
          <h2><Lightbulb size={16} /> O que está ligado</h2>
          <ul className="sim-loads">
            {relays.map((n) => (
              <li key={n.id} className={result.relaysOn.has(n.id) ? 'on' : ''}>
                <Zap size={16} />
                <span>
                  <strong>{n.name}</strong> {n.code}
                  <small>{result.relaysOn.has(n.id) ? 'Armado: a bobina recebe energia' : 'Em repouso'}</small>
                </span>
              </li>
            ))}
            {result.loads.map(({ node, on, reason }) => (
              <li key={node.id} className={on ? 'on' : ''}>
                {on ? <Lightbulb size={16} /> : <LightbulbOff size={16} />}
                <span>
                  <strong>{node.name}</strong> {node.code}
                  <small>{REASON[reason]}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2><Flame size={16} /> Testar um curto</h2>
          <p className="muted">Escolha um fio, ou clique nele, e encoste-o no chassi.</p>
          <select aria-label="Fio para o curto" value={wireId} onChange={(e) => setWireId(e.target.value)}>
            <option value="">Escolha o fio</option>
            {project.wires.map((w) => (
              <option key={w.id} value={w.id}>{w.label}</option>
            ))}
          </select>
          <div className="button-row">
            <button className="btn small danger" disabled={!wireId} onClick={() => change({ ...state, shorted: [wireId] })}>
              Encostar no chassi
            </button>
            {state.shorted.length > 0 && (
              <button className="btn small" onClick={() => change({ ...state, shorted: [] })}>
                Consertar {wireLabel(state.shorted[0])}
              </button>
            )}
          </div>
        </section>
        <button className="btn small" onClick={() => { setEvents([]); setWireId(''); setState(IDLE); }}>
          <RotateCcw size={14} /> Recomeçar
        </button>
        <p className="footnote">
          O simulador mostra o que liga e o que queima. Ele não calcula tensão nem o que acontece dentro da ECU e do CDI, e considera o motor desligado.
        </p>
      </aside>
      <div className="canvas-column">
        <div className="canvas-toolbar">
          <span className="sim-legend">
            <i className="hot" /> Positivo <i className="ground" /> Terra <i className="active" /> Funcionando
          </span>
          <div className="button-pair">
            <ZoomButtons view={view} />
          </div>
        </div>
        <div className="viewport" ref={view.viewport}>
          <SchematicCanvas
            project={project}
            zoom={view.zoom}
            selection={wireId ? { kind: 'wire', id: wireId } : null}
            litWires={null}
            problemIds={NONE}
            pendingPin={null}
            hintPins={NONE}
            energy={energy}
            onSelect={(s) => setWireId(s?.kind === 'wire' ? s.id : '')}
            onPin={({ nodeId }) => {
              const first = controls.find((c) => c.node.id === nodeId);
              if (first) setPosition(first.key, ((state.positions[first.key] ?? 0) + 1) % first.control.positions.length);
            }}
          />
        </div>
      </div>
    </div>
  );
};
