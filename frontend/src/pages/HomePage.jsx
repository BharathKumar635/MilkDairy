import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FarmersIcon,
  AnimalsTreatedIcon,
  VillagesIcon,
  TotalAnimalsIcon,
} from '../components/common/Icons.jsx';
import dairyFarmCareImg from '../assets/images/dairy-farm-care.jpg';
import dairyVillagesImg from '../assets/images/dairy-villages.jpg';
import veterinaryCareImg from '../assets/images/veterinary-care.jpg';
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
    key: 'animalsTreated',
    label: 'Animals Treated',
    caption: 'Unique cows & buffaloes treated',
    icon: AnimalsTreatedIcon,
    accent: 'green',
  },
  {
    key: 'registeredVillages',
    label: 'Registered Villages',
    caption: 'Unique villages served',
    icon: VillagesIcon,
    accent: 'blue',
  },
  {
    key: 'totalAnimals',
    label: 'Total Cows / Animals',
    caption: 'Approved cow & animal records',
    icon: TotalAnimalsIcon,
    accent: 'green',
  },
];

const OPERATIONS_HIGHLIGHTS = [
  {
    id: 'farmers-livestock',
    image: dairyFarmCareImg,
    badge: 'Farms & Livestock',
    badgeTone: 'green',
    title: 'Farmer & Cow Care',
    description:
      'Supporting dairy farmers with healthy cattle feeding, daily farm care, and verified cow & buffalo records.',
    linkTo: '/cow-products',
    linkLabel: 'View Cow Products',
  },
  {
    id: 'rural-villages',
    image: dairyVillagesImg,
    badge: 'Village Network',
    badgeTone: 'blue',
    title: 'Connected Dairy Villages',
    description:
      'Organizing rural village milk producers and bringing fresh approved milk products from farm to organization.',
    linkTo: '/milk-products',
    linkLabel: 'View Milk Products',
  },
  {
    id: 'vet-services',
    image: veterinaryCareImg,
    badge: 'Animal Health',
    badgeTone: 'green',
    title: 'Veterinary Care & Medicines',
    description:
      'Tracking livestock treatments, mobile veterinary visits, and owner-approved veterinary medicines.',
    linkTo: '/medicines',
    linkLabel: 'View Medicines',
  },
];

export default function HomePage() {
  const [stats, setStats] = useState({
    registeredFarmers: 0,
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
    <div className="home-page">
      <section className="home-hero" aria-label="Milk Dairy Welcome">
        <div className="home-hero-content">
          <span className="home-hero-pill">
            <span className="home-hero-pill-dot" aria-hidden="true" />
            Live Organization Overview
          </span>
          <h2 className="home-hero-title">Modern Dairy &amp; Livestock Operations</h2>
          <p className="home-hero-description">
            Monitor live MongoDB metrics from owner-approved records across partner farms, villages,
            veterinary treatments, milk products, and cow nutrition supplies.
          </p>
          <div className="home-hero-actions">
            <Link to="/updates" className="btn btn-primary">
              Review Updates
            </Link>
            <Link to="/milk-products" className="btn btn-secondary">
              Milk Products
            </Link>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={loadStats}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh Stats'}
            </button>
          </div>
        </div>

        <div className="home-hero-media">
          <img
            src={dairyFarmCareImg}
            alt="Dairy farmers caring for cows, buffaloes, and calves on the farm"
          />
          <div className="home-hero-media-caption">
            <strong>Rural Dairy Community</strong>
            <span>Healthy livestock, clean nutrition &amp; transparent records</span>
          </div>
        </div>
      </section>

      {error && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span>Could not load live statistics: {error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadStats}>
            Retry
          </button>
        </div>
      )}

      <section aria-label="Organization Statistics">
        <div className="section-header">
          <div>
            <h3 className="section-title">Key Organization Metrics</h3>
            <p className="section-subtitle">
              Real-time counts calculated exclusively from owner-approved records.
            </p>
          </div>
        </div>

        <div className="stats-grid">
          {STAT_CARDS.map(({ key, label, caption, icon: Icon, accent }) => (
            <article
              key={key}
              className={`stat-card ${accent === 'green' ? 'stat-card--green' : 'stat-card--blue'}`}
            >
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
      </section>

      <section className="home-visual-section" aria-label="Dairy Operations Gallery">
        <div className="section-header">
          <div>
            <h3 className="section-title">Dairy Operations &amp; Field Services</h3>
            <p className="section-subtitle">
              Connecting village farms, milk production, and veterinary livestock care.
            </p>
          </div>
        </div>

        <div className="home-visual-grid">
          {OPERATIONS_HIGHLIGHTS.map((item) => (
            <article key={item.id} className="home-visual-card">
              <div className="home-visual-media">
                <img src={item.image} alt={item.title} loading="lazy" />
                <span
                  className={`home-visual-badge ${
                    item.badgeTone === 'green' ? 'home-visual-badge--green' : ''
                  }`}
                >
                  {item.badge}
                </span>
              </div>
              <div className="home-visual-body">
                <h4 className="home-visual-title">{item.title}</h4>
                <p className="home-visual-text">{item.description}</p>
                <Link to={item.linkTo} className="home-visual-link">
                  {item.linkLabel} →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
