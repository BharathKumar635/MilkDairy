import { useEffect, useState } from 'react';
import {
  FarmersIcon,
  DoctorsIcon,
  AnimalsTreatedIcon,
  VillagesIcon,
  TotalAnimalsIcon,
} from '../components/common/Icons.jsx';
import { fetchDashboardStats } from '../services/api.js';

const STAT_CARDS = [
  {
    key: 'registeredFarmers',
    label: 'Registered Farmers',
    caption: 'Approved farmer accounts',
    icon: FarmersIcon,
    accent: 'blue',
  },
  {
    key: 'totalDoctors',
    label: 'Total Doctors',
    caption: 'Approved veterinary doctors',
    icon: DoctorsIcon,
    accent: 'green',
  },
  {
    key: 'animalsTreated',
    label: 'Animals Treated',
    caption: 'Unique cows & buffaloes treated',
    icon: AnimalsTreatedIcon,
    accent: 'blue',
  },
  {
    key: 'registeredVillages',
    label: 'Registered Villages',
    caption: 'Unique villages served',
    icon: VillagesIcon,
    accent: 'green',
  },
  {
    key: 'totalAnimals',
    label: 'Total Cows / Animals',
    caption: 'Approved cow & animal records',
    icon: TotalAnimalsIcon,
    accent: 'blue',
  },
];

export default function HomePage() {
  const [stats, setStats] = useState({
    registeredFarmers: 0,
    totalDoctors: 0,
    animalsTreated: 0,
    registeredVillages: 0,
    totalAnimals: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboardStats();
      setStats({
        registeredFarmers: data?.registeredFarmers ?? 0,
        totalDoctors: data?.totalDoctors ?? 0,
        animalsTreated: data?.animalsTreated ?? 0,
        registeredVillages: data?.registeredVillages ?? 0,
        totalAnimals: data?.totalAnimals ?? 0,
      });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'Unable to load dashboard statistics.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-heading">Organization Overview</h2>
          <p className="page-subheading">
            Live Milk Dairy statistics from owner-approved permanent records in MongoDB.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadStats}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span>Could not load live statistics: {error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadStats}>
            Retry
          </button>
        </div>
      )}

      <div className="stats-grid">
        {STAT_CARDS.map(({ key, label, caption, icon: Icon, accent }) => (
          <article key={key} className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">{label}</span>
              <span
                className={`stat-icon-box ${
                  accent === 'green' ? 'stat-icon-box--green' : ''
                }`}
              >
                <Icon size={22} />
              </span>
            </div>
            <p className="stat-value">
              {loading ? '—' : stats[key]}
            </p>
            <p className="stat-caption">{caption}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
