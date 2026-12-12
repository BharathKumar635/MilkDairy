import { useEffect, useState } from 'react';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { fetchDoctors, updateDoctor, deleteDoctor } from '../services/api.js';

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
  const [feedback, setFeedback] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    doctorName: '',
    phoneNumber: '',
    professionalDetails: '',
  });
  const [saving, setSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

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

  const startEditing = (doctor) => {
    setConfirmDeleteId(null);
    setFeedback(null);
    setEditingId(doctor.doctorId);
    setEditForm({
      doctorName: doctor.doctorName || '',
      phoneNumber: doctor.phoneNumber || '',
      professionalDetails: doctor.professionalDetails || '',
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({ doctorName: '', phoneNumber: '', professionalDetails: '' });
  };

  const handleSave = async (doctorId) => {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await updateDoctor(doctorId, {
        doctorName: editForm.doctorName.trim(),
        phoneNumber: editForm.phoneNumber.trim(),
        professionalDetails: editForm.professionalDetails.trim(),
      });
      setEditingId(null);
      setFeedback(`Doctor ${doctorId} updated successfully.`);
      await loadDoctors();
    } catch (err) {
      const message =
        err.response?.data?.details?.map((d) => d.message).join(', ') ||
        err.response?.data?.message ||
        err.message ||
        'Unable to update doctor.';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (doctorId) => {
    setDeletingId(doctorId);
    setError(null);
    setFeedback(null);
    try {
      await deleteDoctor(doctorId);
      setConfirmDeleteId(null);
      setFeedback(`Doctor ${doctorId} deleted successfully.`);
      await loadDoctors();
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'Unable to delete doctor.';
      setError(message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-heading">Registered Doctors</h2>
          <p className="page-subheading">
            Veterinary doctors stored in MongoDB. Use Edit or Delete below, or manage records via Claude + MCP.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <StatusBadge
            tone="success"
            label={loading ? 'Loading...' : `${doctors.length} Registered`}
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

      {feedback && (
        <div className="alert-banner alert-banner--success" role="status">
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadDoctors}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-text">Loading registered doctors...</p>
          </div>
        </Card>
      ) : doctors.length === 0 ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-title">No doctors registered yet</p>
            <p className="empty-state-text">
              Doctors created via Claude + MCP will appear here automatically upon refresh.
            </p>
          </div>
        </Card>
      ) : (
        <div className="doctors-grid">
          {doctors.map((doctor) => {
            const isEditing = editingId === doctor.doctorId;
            const isConfirmingDelete = confirmDeleteId === doctor.doctorId;
            const isDeleting = deletingId === doctor.doctorId;

            return (
              <article key={doctor._id || doctor.doctorId} className="doctor-card">
                <div className="doctor-card-top">
                  <span className="doctor-id-badge">ID: {doctor.doctorId}</span>
                  <span className="doctor-card-meta">
                    {formatDate(doctor.registrationDate)}
                  </span>
                </div>

                {isEditing ? (
                  <div className="form-stack">
                    <label className="form-field">
                      <span className="form-label">Doctor Name</span>
                      <input
                        type="text"
                        className="form-input"
                        value={editForm.doctorName}
                        onChange={(e) =>
                          setEditForm((prev) => ({ ...prev, doctorName: e.target.value }))
                        }
                      />
                    </label>

                    <label className="form-field">
                      <span className="form-label">Phone Number</span>
                      <input
                        type="text"
                        className="form-input"
                        value={editForm.phoneNumber}
                        onChange={(e) =>
                          setEditForm((prev) => ({ ...prev, phoneNumber: e.target.value }))
                        }
                      />
                    </label>

                    <label className="form-field">
                      <span className="form-label">Professional Details (Optional)</span>
                      <input
                        type="text"
                        className="form-input"
                        value={editForm.professionalDetails}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            professionalDetails: e.target.value,
                          }))
                        }
                      />
                    </label>

                    <div className="doctor-card-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleSave(doctor.doctorId)}
                        disabled={saving}
                      >
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={cancelEditing}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <h3 className="doctor-card-name">{doctor.doctorName}</h3>
                      <p className="doctor-card-meta">Phone: {doctor.phoneNumber}</p>
                      {doctor.professionalDetails && (
                        <p className="doctor-card-meta" style={{ marginTop: '4px' }}>
                          Details: {doctor.professionalDetails}
                        </p>
                      )}
                    </div>

                    <div className="doctor-card-actions">
                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(doctor.doctorId)}
                            disabled={isDeleting}
                          >
                            {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={isDeleting}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => startEditing(doctor)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDeleteId(doctor.doctorId)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
