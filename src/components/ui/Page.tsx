import React from 'react';

interface PageProps {
  title: React.ReactNode;
  /** Uma ou duas frases: para que serve a tela e o que fazer nela. */
  intro: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const Page: React.FC<PageProps> = ({ title, intro, actions, children }) => (
  <div className="page">
    <header className="page-header no-print">
      <div>
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
    {children}
  </div>
);

export const EmptyState: React.FC<{ title: string; text: string; children?: React.ReactNode }> = ({
  title,
  text,
  children,
}) => (
  <div className="empty-state">
    <strong>{title}</strong>
    <p>{text}</p>
    {children}
  </div>
);
