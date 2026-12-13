import { useEffect, useState } from 'react';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { MedicinesIcon, SearchIcon } from '../components/common/Icons.jsx';
import { fetchMedicines, resolveMediaUrl } from '../services/api.js';

function formatDate(dateValue) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
}

function formatPrice(cost) {
  if (cost === null || cost === undefined || cost === '') return '—';
  return `₹${Number(cost).toLocaleString()}`;
}

export default function MedicinesPage() {
  const [medicines, setMedicines] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadMedicines = async (query = search) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMedicines(query);
      setMedicines(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to load medicines.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMedicines(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-heading">Approved Medicines</h2>
          <p className="page-subheading">
            Veterinary medicines approved by the owner. Search by medicine name, brand name, or order number.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <StatusBadge
            tone="success"
            label={loading ? 'Loading...' : `${medicines.length} Approved`}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadMedicines(search)}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="search-bar">
        <SearchIcon size={18} />
        <input
          type="search"
          className="search-bar-input"
          placeholder="Search by medicine name, brand name, or order number (e.g. ORD-12345)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search medicines"
        />
        {search && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSearch('')}
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span>Could not load medicines: {error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadMedicines(search)}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-text">Loading approved medicines...</p>
          </div>
        </Card>
      ) : medicines.length === 0 ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-title">
              {search ? 'No matching medicines found' : 'No approved medicines yet'}
            </p>
            <p className="empty-state-text">
              {search
                ? 'Try a different medicine name, brand name, or order number.'
                : 'Medicines submitted by Claude appear in Updates and move here after owner approval.'}
            </p>
          </div>
        </Card>
      ) : (
        <div className="entity-grid">
          {medicines.map((med) => (
            <article key={med._id || med.medicineId} className="entity-card">
              <div className="entity-card-media">
                {med.imageUrl ? (
                  <img
                    src={resolveMediaUrl(med.imageUrl)}
                    alt={med.medicineName || 'Medicine'}
                  />
                ) : (
                  <div className="entity-card-media-placeholder">
                    <MedicinesIcon size={28} />
                    <span>No Image Uploaded</span>
                  </div>
                )}
              </div>

              <div className="entity-card-body">
                <div className="entity-card-top">
                  <span className="order-badge">{med.orderNumber}</span>
                  <StatusBadge tone="success" label="Approved" />
                </div>

                <h3 className="entity-card-title">{med.medicineName || 'Unnamed Medicine'}</h3>

                <ul className="entity-card-meta-list">
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Brand Name</span>
                    <span className="entity-card-meta-value">{med.brandName || '—'}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Price</span>
                    <span className="entity-card-meta-value">{formatPrice(med.cost)}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Expiry Date</span>
                    <span className="entity-card-meta-value">{formatDate(med.expiryDate)}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Manufacturing Date</span>
                    <span className="entity-card-meta-value">
                      {formatDate(med.manufacturingDate)}
                    </span>
                  </li>
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
