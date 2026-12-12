import { useEffect, useState } from 'react';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { fetchDoctors } from '../services/api.js';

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
      const message =
        err.response?.data?.message ||
        err.message ||
        'Unable to load doctors.';
      setError(message);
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
          <h2 className="page-heading">Registered Doctors</h2>
          <p className="page-subheading">
            Veterinary doctors registered with Milk Dairy.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadDoctors}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span>Could not load doctors: {error}</span>
          <button type="button" className="btn btn-secondary" onClick={loadDoctors}>
            Retry
          </button>
        </div>
      )}

      <Card
        title="Doctors Directory"
        badge={
          <StatusBadge
            tone="success"
            label={loading ? 'Loading...' : `${doctors.length} Registered`}
          />
        }
      >
        {loading ? (
          <div className="empty-state">
            <p className="empty-state-text">Loading registered doctors...</p>
          </div>
        ) : doctors.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">No doctors registered yet</p>
            <p className="empty-state-text">
              Doctors added to the database will appear here.
            </p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Doctor ID</th>
                  <th>Doctor Name</th>
                  <th>Phone Number</th>
                  <th>Professional Details</th>
                  <th>Registration Date</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doctor) => (
                  <tr key={doctor._id || doctor.doctorId}>
                    <td>
                      <span className="code-pill">{doctor.doctorId}</span>
                    </td>
                    <td>{doctor.doctorName}</td>
                    <td>{doctor.phoneNumber}</td>
                    <td>{doctor.professionalDetails}</td>
                    <td>{formatDate(doctor.registrationDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
