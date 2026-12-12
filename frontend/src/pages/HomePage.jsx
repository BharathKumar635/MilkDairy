import { useEffect, useState } from 'react';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import BrandLogo from '../components/common/BrandLogo.jsx';
import { fetchBackendHealth } from '../services/api.js';

export default function HomePage() {
  const [healthState, setHealthState] = useState({
    loading: true,
    data: null,
    error: null,
  });

  const loadHealth = async () => {
    setHealthState({ loading: true, data: null, error: null });
    try {
      const data = await fetchBackendHealth();
      setHealthState({ loading: false, data, error: null });
    } catch (err) {
      setHealthState({
        loading: false,
        data: null,
        error: err.message || 'Backend unreachable',
      });
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  const getDbBadge = () => {
    if (healthState.loading) {
      return <StatusBadge tone="neutral" label="Checking..." />;
    }
    if (healthState.error || !healthState.data) {
      return <StatusBadge tone="error" label="API Offline" />;
    }
    const dbStatus = healthState.data.database?.status;
    if (dbStatus === 'connected') {
      return <StatusBadge tone="success" label="Connected" />;
    }
    if (dbStatus === 'not_configured') {
      return <StatusBadge tone="warning" label="Credentials Needed" />;
    }
    return <StatusBadge tone="warning" label={dbStatus || 'Disconnected'} />;
  };

  return (
    <div>
      <div className="page-header">
        <h2 className="page-heading">Milk Dairy Platform</h2>
        <p className="page-subheading">
          Phase 1 project foundation for frontend, backend REST API, MongoDB schemas, and MCP server.
        </p>
      </div>

      <div className="grid-cards">
        <Card
          title="Brand & Design System"
          badge={<StatusBadge tone="success" label="Ready" />}
        >
          <div style={{ marginBottom: '14px' }}>
            <BrandLogo variant="dark" size={44} showSubtitle />
          </div>
          <p className="card-description">
            Sidebar-based responsive layout built with React, Vite, React Router, and Axios.
          </p>
        </Card>

        <Card title="Backend & Database" badge={getDbBadge()}>
          <ul className="kv-list">
            <li className="kv-item">
              <span className="kv-label">API Status</span>
              <span className="kv-value">
                {healthState.loading
                  ? 'Checking...'
                  : healthState.error
                  ? 'Offline'
                  : healthState.data?.status || 'ok'}
              </span>
            </li>
            <li className="kv-item">
              <span className="kv-label">Database</span>
              <span className="kv-value">
                {healthState.data?.database?.name || 'milk_dairy'}
              </span>
            </li>
            <li className="kv-item">
              <span className="kv-label">Collections</span>
              <span className="kv-value">6 Mongoose Models</span>
            </li>
          </ul>
          <div style={{ marginTop: '14px' }}>
            <button type="button" className="btn btn-secondary" onClick={loadHealth}>
              Refresh Health Check
            </button>
          </div>
        </Card>

        <Card
          title="Architecture Layers"
          badge={<StatusBadge tone="neutral" label="Phase 1" />}
        >
          <ul className="kv-list">
            <li className="kv-item">
              <span className="kv-label">Frontend</span>
              <span className="kv-value">React + Vite (JS)</span>
            </li>
            <li className="kv-item">
              <span className="kv-label">Backend</span>
              <span className="kv-value">Express + Mongoose</span>
            </li>
            <li className="kv-item">
              <span className="kv-label">MCP Server</span>
              <span className="kv-value">TypeScript Streamable HTTP</span>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
