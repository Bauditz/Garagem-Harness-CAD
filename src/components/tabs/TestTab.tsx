import { Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { TestStep } from '../../engine/testPlan';
import { getTestPlan, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';

const TestList: React.FC<{ title: string; text: string; icon: React.ReactNode; steps: TestStep[]; failed: string }> = ({
  title,
  text,
  icon,
  steps,
  failed,
}) => {
  const checks = useProject().testChecks;
  const toggle = useHarnessStore((s) => s.toggleTestCheck);
  const done = steps.filter((s) => checks[s.key]).length;
  return (
    <section className="card test-list">
      <h2>
        {icon} {title}
        <span className="count">
          {done} de {steps.length}
        </span>
      </h2>
      <p>{text}</p>
      <ul>
        {steps.map((s) => (
          <li key={s.key} className={checks[s.key] ? 'done' : ''}>
            <label>
              <input type="checkbox" className="big-check" checked={Boolean(checks[s.key])} onChange={() => toggle(s.key)} />
              <strong>{s.a}</strong>
              <span aria-hidden="true">↔</span>
              <strong>{s.b}</strong>
              <small>{s.note}</small>
            </label>
          </li>
        ))}
      </ul>
      <p className="failed">
        <strong>Deu diferente?</strong> {failed}
      </p>
    </section>
  );
};

export const TestTab: React.FC = () => {
  const project = useProject();
  const plan = getTestPlan(project);
  return (
    <Page
      title={<>Teste com multímetro <HelpTip term="continuity" /></>}
      intro="Faça estas medições com o chicote pronto, antes de ligar a bateria pela primeira vez."
    >
      {plan.mustBeep.length === 0 ? (
        <EmptyState title="Nada para medir ainda" text="O roteiro aparece quando houver fios entre as peças." />
      ) : (
        <>
          <ol className="prep">
            <li>Desligue a bateria.</li>
            <li>Tire os fusíveis e os relés.</li>
            <li>Desconecte módulos, estator, lâmpadas e motores: ligados, eles apitam e parecem curto.</li>
            <li>Ponha o multímetro no símbolo de som e encoste uma ponta na outra para ouvir o apito.</li>
          </ol>
          <div className="two-columns">
            <TestList
              title="Deve apitar"
              icon={<Volume2 size={18} />}
              text="Encoste uma ponta em cada lugar. O apito mostra que o fio está inteiro."
              steps={plan.mustBeep}
              failed="Sem apito, há crimp solto, terminal mal encaixado ou fio no pino errado."
            />
            <TestList
              title="Não pode apitar"
              icon={<VolumeX size={18} />}
              text="Silêncio é o certo: os dois pontos precisam estar separados."
              steps={plan.mustNotBeep}
              failed="Se apitou, há curto ou pinos trocados. Não ligue a bateria até achar."
            />
          </div>
        </>
      )}
    </Page>
  );
};
