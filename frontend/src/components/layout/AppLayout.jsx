import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Navbar from './Navbar.jsx';
import { fetchPendingUpdates } from '../../services/api.js';

const ROUTE_TITLES = {
  '/': 'Home',
  '/milk-products': 'Milk Products',
  '/medicines': 'Medicines',
  '/cow-products': 'Cow Products',
  '/feed-products': 'Cow Products',
  '/updates': 'Updates',
};

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const location = useLocation();
  const pageTitle = ROUTE_TITLES[location.pathname] || 'Milk Dairy';

  const refreshPendingCount = useCallback(async () => {
    try {
      const response = await fetchPendingUpdates();
      setPendingCount(response?.pendingCount ?? response?.data?.length ?? 0);
    } catch {
      // Keep previous count if backend is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    refreshPendingCount();
  }, [location.pathname, refreshPendingCount]);

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-wrapper">
        <Navbar
          pageTitle={pageTitle}
          pendingCount={pendingCount}
          onMenuToggle={() => setSidebarOpen((prev) => !prev)}
        />
        <main className="main-content">
          <Outlet context={{ refreshPendingCount }} />
        </main>
      </div>
    </div>
  );
}
