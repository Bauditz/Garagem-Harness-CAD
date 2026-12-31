import { AlertTriangle, Check, FolderOpen, OctagonAlert } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { applyPinList, importWires, parsePinList, previewWireImport } from '../../engine/importList';
import { decimal, plural } from '../../format';
import { useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { toastWithUndo } from '../actions';
import { Modal } from '../ui/Modal';

const EXAMPLES = {
  wires: 'De\tPara\tBitola\tCor\tMedida\nECU1:13\tFB1:F2\t1,5\tVermelho\t900\nECU1:20\tTPS1:3\t0,5\tVerde/Preto\t700',
  pins: 'Pino\tFunção\n1\tAlimentação 12 V\n2\tTerra\n3\tSinal do sensor',
};

const ICON = { ok: Check, warning: AlertTriangle, error: OctagonAlert };

export const ImportModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const project = useProject();
  const nodes = project.nodes.filter((n) => n.kind !== 'splice');
  const [kind, setKind] = useState<'wires' | 'pins'>('wires');
  const [text, setText] = useState('');
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set());
  const [nodeId, setNodeId] = useState(nodes[0]?.id ?? '');
  const wires = useMemo(() => previewWireImport(project, kind === 'wires' ? text : ''), [project, kind, text]);
  const pins = useMemo(() => parsePinList(kind === 'pins' ? text : ''), [kind, text]);
  const chosen = wires.rows.filter((r) => r.status !== 'error' && !skipped.has(r.line));
  const node = project.nodes.find((n) => n.id === nodeId);
  const problem = kind === 'wires' ? wires.problem : pins.problem;

  const change = (next: string) => {
    setText(next);
    setSkipped(new Set());
  };

  const apply = () => {
    const { updateProject } = useHarnessStore.getState();
    if (kind === 'wires') updateProject((p) => importWires(p, chosen));
    else updateProject((p) => ({ ...p, nodes: p.nodes.map((n) => (n.id === nodeId ? applyPinList(n, pins.pins) : n)) }));
    toastWithUndo(
      kind === 'wires' ? `${plural(chosen.length, 'fio importado', 'fios importados')}.` : `Pinagem de ${node?.code} atualizada.`
    );
    onClose();
  };

  return (
    <Modal title="Importar lista" wide onClose={onClose}>
      <div className="segmented large" role="group" aria-label="O que importar">
        <button aria-pressed={kind === 'wires'} onClick={() => { setKind('wires'); change(''); }}>
          Lista de fios
        </button>
        <button aria-pressed={kind === 'pins'} onClick={() => { setKind('pins'); change(''); }}>
          Pinagem de uma peça
        </button>
      </div>
      <p className="muted">
        {kind === 'wires'
          ? 'Copie as colunas no Excel e cole aqui. De e Para são obrigatórias, escritas como peça:pino. Bitola, Cor, Listra, Medida, Corrente e Etiqueta são opcionais.'
          : 'Copie do manual duas colunas: o número do pino e a função. O app atualiza os pinos que já existem e cria os que faltam.'}
      </p>
      {kind === 'pins' && (
        <label>
          Peça
          <select value={nodeId} onChange={(e) => setNodeId(e.target.value)}>
            {nodes.length === 0 && <option value="">Coloque a peça no desenho primeiro</option>}
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.code}, {n.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <textarea rows={6} value={text} aria-label="Lista para importar" placeholder={EXAMPLES[kind]} onChange={(e) => change(e.target.value)} />
      <div className="button-row">
        <label className="btn small file-button">
          <FolderOpen size={15} /> Abrir CSV
          <input
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/plain"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) change(await readText(file));
            }}
          />
        </label>
        <button className="btn small" onClick={() => change(EXAMPLES[kind])}>
          Ver com um exemplo
        </button>
      </div>
      {problem && (
        <p className="note error" role="alert">
          <OctagonAlert size={17} /> <span>{problem}</span>
        </p>
      )}
      {wires.rows.length > 0 && (
        <div className="table-wrap import-preview">
          <table>
            <thead>
              <tr>
                <th>Linha</th>
                <th>De → Para</th>
                <th>Fio</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {wires.rows.map((r) => {
                const Icon = ICON[r.status];
                const { gaugeMm2, color, stripe, lengthMm } = r.values;
                return (
                  <tr key={r.line} className={`import-${r.status}`}>
                    <td>
                      <label className="checkbox">
                        <input
                          type="checkbox"
                          disabled={r.status === 'error'}
                          checked={r.status !== 'error' && !skipped.has(r.line)}
                          onChange={(e) => {
                            const next = new Set(skipped);
                            if (e.target.checked) next.delete(r.line);
                            else next.add(r.line);
                            setSkipped(next);
                          }}
                        />
                        {r.line}
                      </label>
                    </td>
                    <td>{r.from || '?'} → {r.to || '?'}</td>
                    <td>
                      {[
                        gaugeMm2 && `${decimal(gaugeMm2, 2)} mm²`,
                        [color?.name, stripe?.name].filter(Boolean).join(' / '),
                        lengthMm && `${lengthMm} mm`,
                      ].filter(Boolean).join(', ')}
                    </td>
                    <td>
                      <span className="import-status">
                        <Icon size={15} /> {r.messages.join('. ') || 'Pronto'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {kind === 'pins' && pins.pins.length > 0 && (
        <div className="table-wrap import-preview">
          <table>
            <thead>
              <tr>
                <th>Pino</th>
                <th>Função nova</th>
                <th>Hoje</th>
              </tr>
            </thead>
            <tbody>
              {pins.pins.map((p, i) => (
                <tr key={i}>
                  <td>{p.number}</td>
                  <td>{p.label}</td>
                  <td>{node?.pins.find((x) => x.number.toLowerCase() === p.number.toLowerCase())?.label ?? 'Pino novo'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button
        className="btn primary"
        disabled={kind === 'wires' ? chosen.length === 0 : !node || pins.pins.length === 0 || problem !== null}
        onClick={apply}
      >
        {kind === 'wires' ? `Importar ${plural(chosen.length, 'fio', 'fios')}` : `Importar ${plural(pins.pins.length, 'pino', 'pinos')}`}
      </button>
    </Modal>
  );
};

/** O Excel antigo grava CSV em Windows-1252: sem isto os acentos viram símbolos. */
async function readText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
