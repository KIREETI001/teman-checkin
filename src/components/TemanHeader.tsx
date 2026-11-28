import { Link } from "@tanstack/react-router";

export function TemanHeader({ family = false }: { family?: boolean }) {
  return (
    <header className="teman-header">
      <Link to="/" className="teman-wordmark" aria-label="Teman home">
        Teman<span className="teman-wordmark-dot">.</span>
      </Link>
      <nav className="teman-progress" aria-label="Care workflow">
        <span className={!family ? "is-current" : ""}>① Daily call</span>
        <span className="progress-arrow" aria-hidden="true">
          →
        </span>
        <span className={!family ? "is-current" : ""}>② Teman notices</span>
        <span className="progress-arrow" aria-hidden="true">
          →
        </span>
        <span className={family ? "is-current" : ""} aria-current={family ? "step" : undefined}>
          ③ Family plan (ALLY)
        </span>
      </nav>
    </header>
  );
}
