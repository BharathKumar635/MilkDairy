import { NavLink } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo.jsx';

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'is-visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`} aria-label="Primary Navigation">
        <div className="sidebar-header">
          <BrandLogo variant="light" size={36} showSubtitle />
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            Close
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Platform</div>
          <NavLink
            to="/"
            end
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={onClose}
          >
            <span>Overview</span>
            <span className="sidebar-tag">Phase 1</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          Milk Dairy Foundation
        </div>
      </aside>
    </>
  );
}
