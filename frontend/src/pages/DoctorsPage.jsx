import { useEffect, useState } from 'react';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { DoctorsIcon } from '../components/common/Icons.jsx';
import { fetchDoctors, resolveMediaUrl } from '../services/api.js';

function formatDate(dateValue) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
}

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDoctors = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDoctors();
      setDoctors(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to load doctors.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, []);

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-heading">Approved Doctors</h2>
          <p className="page-subheading">
            Owner-approved veterinary doctors registered with Milk Dairy. New doctors are reviewed and approved in Updates.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <StatusBadge
            tone="success"
            label={loading ? 'Loading...' : `${doctors.length} Approved`}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadDoctors}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span>Could not load doctors: {error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadDoctors}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-text">Loading approved doctors...</p>
          </div>
        </Card>
      ) : doctors.length === 0 ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-title">No approved doctors yet</p>
            <p className="empty-state-text">
              Doctors submitted by Claude appear in Updates and move here after owner approval.
            </p>
          </div>
        </Card>
      ) : (
        <div className="entity-grid">
          {doctors.map((doctor) => (
            <article key={doctor._id || doctor.doctorId} className="entity-card">
              {doctor.imageUrl && (
                <div className="entity-card-media">
                  <img
                    src={resolveMediaUrl(doctor.imageUrl)}
                    alt={doctor.doctorName}
                  />
                </div>
              )}

              <div className="entity-card-body">
                <div className="entity-card-top">
                  <span className="id-badge">ID: {doctor.doctorId}</span>
                  <StatusBadge tone="success" label="Approved" />
                </div>

                <h3 className="entity-card-title">{doctor.doctorName}</h3>

                <ul className="entity-card-meta-list">
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Phone Number</span>
                    <span className="entity-card-meta-value">{doctor.phoneNumber}</span>
                  </li>
                  {doctor.professionalDetails && (
                    <li className="entity-card-meta-item">
                      <span className="entity-card-meta-label">Details</span>
                      <span className="entity-card-meta-value">{doctor.professionalDetails}</span>
                    </li>
                  )}
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Registered</span>
                    <span className="entity-card-meta-value">
                      {formatDate(doctor.registrationDate)}
                    </span>
                  </li>
                </ul>

                {!doctor.imageUrl && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12px',
                      color: 'var(--color-text-light)',
                      marginTop: 'auto',
                    }}
                  >
                    <DoctorsIcon size={15} />
                    <span>Verified Veterinary Doctor</span>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
