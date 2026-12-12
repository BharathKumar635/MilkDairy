export default function StatusBadge({ tone = 'neutral', label }) {
  return (
    <span className={`status-badge status-badge--${tone}`}>
      {label}
    </span>
  );
}
