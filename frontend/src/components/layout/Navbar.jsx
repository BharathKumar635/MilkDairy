import { NavLink } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo.jsx';
import StatusBadge from '../common/StatusBadge.jsx';
import { UpdatesIcon } from '../common/Icons.jsx';

export default function Navbar({ pageTitle, pendingCount = 0, onMenuToggle }) {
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
        <NavLink
          to="/updates"
          className={({ isActive }) =>
            `navbar-updates-link ${isActive ? 'active' : ''}`
          }
        >
          <UpdatesIcon size={16} />
          <span>Updates</span>
          <span className="navbar-updates-count" aria-label={`${pendingCount} pending updates`}>
            {pendingCount}
          </span>
        </NavLink>
        <StatusBadge tone="success" label="Milk Dairy" />
      </div>
    </header>
  );
}
