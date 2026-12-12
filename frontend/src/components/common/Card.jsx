export default function Card({ title, badge, children, className = '' }) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || badge) && (
        <header className="card-header">
          {title && <h2 className="card-title">{title}</h2>}
          {badge && <div>{badge}</div>}
        </header>
      )}
      <div>{children}</div>
    </section>
  );
}
