import { Download, Wrench } from 'lucide-react';
import React from 'react';
import { bomCsv, downloadTextFile, safeFileName } from '../../engine/exporters';
import { getBom, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { decimal, money, plural } from '../../format';
import { NumberField } from '../ui/Fields';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';

export const BomTab: React.FC = () => {
  const project = useProject();
  const setPrice = useHarnessStore((s) => s.setBomPrice);
  const bom = getBom(project);
  const categories = [...new Set(bom.rows.map((r) => r.category))];

  return (
    <Page
      title={<>Lista de materiais <HelpTip term="bom" /></>}
      intro="Tudo o que falta comprar. O fio já inclui 15% de sobra. Preencha os preços para ver o custo."
      actions={
        <>
          <div className="total">
            <span>Total estimado</span>
            <strong>{money(bom.total)}</strong>
            {bom.missingPrices > 0 && <small>Falta somar {plural(bom.missingPrices, 'item', 'itens')} sem preço</small>}
          </div>
          <button
            className="btn"
            disabled={bom.rows.length === 0}
            onClick={() => downloadTextFile(`materiais-${safeFileName(project.name)}.csv`, bomCsv(bom), 'text/csv;charset=utf-8')}
          >
            <Download size={16} /> Planilha
          </button>
        </>
      }
    >
      {bom.rows.length === 0 ? (
        <EmptyState title="Nada para comprar ainda" text="A lista se monta sozinha conforme você desenha o chicote." />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Quantidade</th>
                  <th>Preço unitário (R$)</th>
                  <th className="right">Subtotal</th>
                </tr>
              </thead>
              {categories.map((category) => (
                <tbody key={category}>
                  <tr className="group-row">
                    <th colSpan={4}>
                      {category} {category === 'Terminais' && <HelpTip term="terminal" />}
                      {category === 'Vedação' && <HelpTip term="seal" />}
                      {category === 'Emendas' && <HelpTip term="splice" />}
                    </th>
                  </tr>
                  {bom.rows.filter((r) => r.category === category).map((r) => (
                    <tr key={r.key}>
                      <td>
                        {r.description}
                        {r.detail && <small className="detail">{r.detail}</small>}
                      </td>
                      <td>
                        {decimal(r.qty, 2)} {r.unit}
                      </td>
                      <td>
                        <NumberField
                          aria-label={`Preço de ${r.description}`}
                          value={r.unitPrice}
                          placeholder="Sem preço"
                          onChange={(v) => setPrice(r.priceKey, v)}
                          onClear={() => setPrice(r.priceKey, null)}
                        />
                      </td>
                      <td className="right">{r.unitPrice === null ? '' : money(r.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
          <p className="footnote">
            O preço vale para todos os itens do mesmo tipo: mudar o de um terminal muda o de todos. Os preços que já vêm preenchidos são só um ponto de partida.
          </p>
          <section className="card">
            <h2>
              <Wrench size={17} /> Ferramentas para este projeto
            </h2>
            <ul className="tools">
              {bom.tools.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        </>
      )}
    </Page>
  );
};
