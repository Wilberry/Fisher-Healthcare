import type { ReactNode } from 'react';

export type PageIntroProps = {
  eyebrow: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
};

/** Consistent, readable entrance to an interior page; existing navigation and actions remain native. */
export function PageIntro({ eyebrow, title, description, actions }: PageIntroProps) {
  return <header className="fisher-page-intro">
    <div className="fisher-page-intro-copy">
      <p className="fisher-eyebrow"><span aria-hidden="true" className="fisher-intro-indicator"/>{eyebrow}</p>
      <h1 className="fisher-section-title">{title}</h1>
      {description && <p className="fisher-lead">{description}</p>}
    </div>
    {actions && <div className="fisher-page-intro-actions">{actions}</div>}
  </header>;
}
