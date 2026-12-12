import logoUrl from '../../assets/milk-dairy-logo.svg';

export default function BrandLogo({ variant = 'light', size = 36, showSubtitle = false }) {
  const variantClass = variant === 'dark' ? 'brand-logo--dark' : 'brand-logo--light';

  return (
    <div className={`brand-logo ${variantClass}`}>
      <img
        src={logoUrl}
        alt="Milk Dairy"
        width={size}
        height={size}
        style={{ display: 'block', flexShrink: 0 }}
      />
      <div className="brand-logo-text">
        <span className="brand-logo-name">Milk Dairy</span>
        {showSubtitle && (
          <span className="brand-logo-subtitle">Dairy Management</span>
        )}
      </div>
    </div>
  );
}
