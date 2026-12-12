import BrandLogo from '../common/BrandLogo.jsx';
import StatusBadge from '../common/StatusBadge.jsx';

export default function Navbar({ pageTitle, onMenuToggle }) {
  return (
    <header className="navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="navbar-menu-btn"
          onClick={onMenuToggle}
          aria-label="Open navigation menu"
        >
          Menu
        </button>
        <div className="navbar-brand-mobile">
          <BrandLogo variant="dark" size={30} />
        </div>
        <h1 className="navbar-page-title">{pageTitle}</h1>
      </div>

      <div className="navbar-right">
        <StatusBadge tone="success" label="Milk Dairy" />
      </div>
    </header>
  );
}
