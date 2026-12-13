import { NavLink } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo.jsx';
import {
  HomeIcon,
  MilkProductsIcon,
  MedicinesIcon,
  FeedProductsIcon,
} from '../common/Icons.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/milk-products', label: 'Milk Products', icon: MilkProductsIcon, end: false },
  { to: '/medicines', label: 'Medicines', icon: MedicinesIcon, end: false },
  { to: '/cow-products', label: 'Cow Products', icon: FeedProductsIcon, end: false },
];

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
          <div className="sidebar-section-label">Navigation</div>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <span className="sidebar-link-content">
                <Icon size={18} />
                <span>{label}</span>
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          Milk Dairy Management
        </div>
      </aside>
    </>
  );
}
