import { GraduationCap, Search } from 'lucide-react';
import React, { useState } from 'react';
import changelog from '../../../docs/garagem-harness-cad-changelog.md?raw';
import { GLOSSARY } from '../../learn/glossary';
import { LESSONS } from '../../learn/lessons';
import { startProject } from '../actions';
import { Page } from '../ui/Page';

export const LearnTab: React.FC = () => {
  const [query, setQuery] = useState('');
  const text = query.trim().toLowerCase();
  const entries = Object.values(GLOSSARY)
    .filter((e) => `${e.term} ${e.short}`.toLowerCase().includes(text))
    .sort((a, b) => a.term.localeCompare(b.term, 'pt-BR'));

  return (
    <Page title="Aprender" intro="Cinco aulas curtas e o significado de cada termo que aparece no app.">
      <section className="start-row">
        <div>
          <h2>Aprenda fazendo</h2>
          <p>Desenhe um farol auxiliar com relé. O app mostra cada clique.</p>
        </div>
        <button className="btn primary" onClick={() => startProject('guide')}>
          <GraduationCap size={17} /> Fazer a aula guiada
        </button>
      </section>

      <div className="lessons">
        {LESSONS.map((l, i) => (
          <details key={l.id} name="aulas">
            <summary>
              <span className="stage-number">{i + 1}</span>
              <strong>{l.title}</strong>
              <small>{l.minutes} min</small>
            </summary>
            <p>{l.intro}</p>
            <ol>
              {l.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p>
              <strong>Erros comuns</strong>
            </p>
            <ul>
              {l.mistakes.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </details>
        ))}
      </div>

      <section>
        <div className="section-title">
          <h2>Glossário</h2>
          <label className="search">
            <Search size={15} />
            <input type="search" value={query} placeholder="Procurar termo" aria-label="Procurar termo" onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
        <dl className="glossary">
          {entries.map((e) => (
            <div key={e.term}>
              <dt>{e.term}</dt>
              <dd>{e.short}</dd>
            </div>
          ))}
        </dl>
        {entries.length === 0 && <p className="muted">Nenhum termo com essa palavra.</p>}
      </section>

      <details className="changelog">
        <summary>Notas de versão ({__APP_VERSION__})</summary>
        <pre>{changelog}</pre>
      </details>
    </Page>
  );
};
