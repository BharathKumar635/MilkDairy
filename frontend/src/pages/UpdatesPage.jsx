import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import {
  fetchPendingUpdates,
  approvePendingUpdate,
  savePendingUpdate,
  discardPendingUpdate,
  uploadImageFile,
  resolveMediaUrl,
} from '../services/api.js';

const CATEGORY_LABELS = {
  doctor: 'Doctor',
  farmer: 'Farmer',
  animal: 'Animal / Cow',
  medicine: 'Medicine',
  feed_product: 'Feed & Product',
};

const CATEGORY_FIELDS = {
  doctor: [
    { key: 'doctorName', label: 'Doctor Name', type: 'text', required: true },
    { key: 'phoneNumber', label: 'Phone Number', type: 'text', required: true },
    { key: 'professionalDetails', label: 'Professional Details', type: 'text', required: false },
  ],
  farmer: [
    { key: 'farmerName', label: 'Farmer Name', type: 'text', required: true },
    { key: 'phoneNumber', label: 'Phone Number', type: 'text', required: true },
    { key: 'village', label: 'Village', type: 'text', required: true },
    { key: 'address', label: 'Address', type: 'text', required: false },
  ],
  animal: [
    { key: 'farmerName', label: 'Farmer Name', type: 'text', required: true },
    { key: 'mobileNumber', label: 'Mobile Number', type: 'text', required: true },
    { key: 'animalType', label: 'Animal Type (Cow / Buffalo)', type: 'text', required: false },
    { key: 'breed', label: 'Breed', type: 'text', required: false },
    { key: 'village', label: 'Village', type: 'text', required: false },
  ],
  medicine: [
    { key: 'medicineName', label: 'Medicine Name', type: 'text', required: true },
    { key: 'brandName', label: 'Medicine Brand Name', type: 'text', required: true },
    { key: 'expiryDate', label: 'Expiry Date', type: 'date', required: true },
    { key: 'cost', label: 'Cost', type: 'number', required: true },
  ],
  feed_product: [
    { key: 'productName', label: 'Product Name', type: 'text', required: true },
    { key: 'productBrand', label: 'Product Brand', type: 'text', required: true },
    { key: 'numberOfCages', label: 'Number of Cages', type: 'number', required: true },
    { key: 'price', label: 'Price', type: 'number', required: true },
  ],
};

function toInputValue(key, value) {
  if (value === undefined || value === null) return '';
  if (key === 'expiryDate') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return String(value);
}

function formatDisplayValue(key, value) {
  if (value === undefined || value === null || value === '') return '—';
  if (key === 'expiryDate') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString();
    }
  }
  if (key === 'cost' || key === 'price') {
    return `₹${Number(value).toLocaleString()}`;
  }
  return String(value);
}

export default function UpdatesPage() {
  const outletContext = useOutletContext() || {};
  const { refreshPendingCount } = outletContext;

  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [draftPayloads, setDraftPayloads] = useState({});
  const [draftImages, setDraftImages] = useState({});
  const [uploadingId, setUploadingId] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  const loadUpdates = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchPendingUpdates();
      setUpdates(Array.isArray(response?.data) ? response.data : []);
      if (refreshPendingCount) {
        refreshPendingCount();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to load pending updates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpdates();
  }, []);

  const startEditing = (item) => {
    setFeedback(null);
    setError(null);
    setEditingId(item.updateId);
    const initialDraft = {};
    const fields = CATEGORY_FIELDS[item.category] || [];
    for (const f of fields) {
      initialDraft[f.key] = toInputValue(f.key, item.payload?.[f.key]);
    }
    setDraftPayloads((prev) => ({ ...prev, [item.updateId]: initialDraft }));
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  const handleFieldChange = (updateId, fieldKey, value) => {
    setDraftPayloads((prev) => ({
      ...prev,
      [updateId]: {
        ...(prev[updateId] || {}),
        [fieldKey]: value,
      },
    }));
  };

  const handleImageSelect = async (updateId, file) => {
    if (!file) return;
    setUploadingId(updateId);
    setError(null);
    setFeedback(null);
    try {
      const uploaded = await uploadImageFile(file);
      const nextUrl = uploaded.imageUrl;
      await savePendingUpdate(updateId, { imageUrl: nextUrl });
      setDraftImages((prev) => ({ ...prev, [updateId]: nextUrl }));
      setUpdates((prev) =>
        prev.map((u) => (u.updateId === updateId ? { ...u, imageUrl: nextUrl } : u))
      );
      setFeedback(`Image uploaded for ${updateId}. Click Save & Approve when ready.`);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Image upload failed.');
    } finally {
      setUploadingId(null);
    }
  };

  const handleRemoveImage = async (updateId) => {
    setUploadingId(updateId);
    setError(null);
    try {
      await savePendingUpdate(updateId, { imageUrl: '' });
      setDraftImages((prev) => ({ ...prev, [updateId]: '' }));
      setUpdates((prev) =>
        prev.map((u) => (u.updateId === updateId ? { ...u, imageUrl: '' } : u))
      );
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to remove image.');
    } finally {
      setUploadingId(null);
    }
  };

  const handleApprove = async (item) => {
    const updateId = item.updateId;
    setProcessingId(updateId);
    setError(null);
    setFeedback(null);

    try {
      const draft = draftPayloads[updateId];
      const payloadToApprove = draft ? { ...item.payload, ...draft } : item.payload;
      const imageUrl =
        draftImages[updateId] !== undefined ? draftImages[updateId] : item.imageUrl || '';

      const res = await approvePendingUpdate(updateId, {
        payload: payloadToApprove,
        imageUrl,
      });

      setEditingId(null);
      setFeedback(res?.message || `${CATEGORY_LABELS[item.category]} approved successfully.`);
      await loadUpdates();
    } catch (err) {
      const details = err.response?.data?.details?.map((d) => d.message).join(', ');
      setError(details || err.response?.data?.message || err.message || 'Approval failed.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDiscard = async (updateId) => {
    setProcessingId(updateId);
    setError(null);
    setFeedback(null);
    try {
      await discardPendingUpdate(updateId);
      setFeedback(`Pending update ${updateId} discarded.`);
      await loadUpdates();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to discard update.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-heading">Pending Updates &amp; Owner Approval</h2>
          <p className="page-subheading">
            Review records submitted by Claude via MCP, edit details or add an optional image, then click Save &amp; Approve to make them permanent.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <StatusBadge
            tone={updates.length > 0 ? 'warning' : 'success'}
            label={loading ? 'Loading...' : `${updates.length} Pending`}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadUpdates}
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
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadUpdates}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-text">Loading pending updates...</p>
          </div>
        </Card>
      ) : updates.length === 0 ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-title">No pending updates</p>
            <p className="empty-state-text">
              New doctors, farmers, animals, medicines, or feed products created through Claude will appear here for your approval.
            </p>
          </div>
        </Card>
      ) : (
        <div className="entity-grid">
          {updates.map((item) => {
            const isEditing = editingId === item.updateId;
            const isBusy = processingId === item.updateId || uploadingId === item.updateId;
            const fields = CATEGORY_FIELDS[item.category] || [];
            const activePayload = isEditing
              ? draftPayloads[item.updateId] || item.payload
              : item.payload;
            const activeImageUrl =
              draftImages[item.updateId] !== undefined
                ? draftImages[item.updateId]
                : item.imageUrl || '';

            return (
              <article key={item.updateId} className="entity-card">
                <div className="entity-card-body">
                  <div className="entity-card-top">
                    <span className="id-badge">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    <StatusBadge tone="warning" label="Pending Approval" />
                  </div>

                  <div className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Assigned ID</span>
                    <span className="entity-card-meta-value">{item.generatedId}</span>
                  </div>

                  {isEditing ? (
                    <div className="form-stack">
                      {fields.map((field) => (
                        <label key={field.key} className="form-field">
                          <span className="form-label">
                            {field.label}
                            {field.required ? ' *' : ''}
                          </span>
                          <input
                            type={field.type}
                            className="form-input"
                            value={activePayload?.[field.key] ?? ''}
                            onChange={(e) =>
                              handleFieldChange(item.updateId, field.key, e.target.value)
                            }
                          />
                        </label>
                      ))}
                    </div>
                  ) : (
                    <ul className="entity-card-meta-list">
                      {fields.map((field) => (
                        <li key={field.key} className="entity-card-meta-item">
                          <span className="entity-card-meta-label">{field.label}</span>
                          <span className="entity-card-meta-value">
                            {formatDisplayValue(field.key, item.payload?.[field.key])}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="image-upload-box">
                    <span className="form-label">Optional Image</span>
                    {activeImageUrl && (
                      <div className="image-preview-wrap">
                        <img
                          src={resolveMediaUrl(activeImageUrl)}
                          alt={`${CATEGORY_LABELS[item.category]} preview`}
                        />
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <label className="btn btn-secondary btn-sm" style={{ margin: 0 }}>
                        {uploadingId === item.updateId
                          ? 'Uploading...'
                          : activeImageUrl
                          ? 'Replace Image'
                          : 'Upload Image'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          style={{ display: 'none' }}
                          disabled={isBusy}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            handleImageSelect(item.updateId, file);
                          }}
                        />
                      </label>
                      {activeImageUrl && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={isBusy}
                          onClick={() => handleRemoveImage(item.updateId)}
                        >
                          Remove Image
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="entity-card-actions">
                    <button
                      type="button"
                      className="btn btn-approve btn-sm"
                      disabled={isBusy}
                      onClick={() => handleApprove(item)}
                    >
                      {processingId === item.updateId ? 'Approving...' : 'Save & Approve'}
                    </button>

                    {isEditing ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                        onClick={cancelEditing}
                      >
                        Cancel Edit
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                        onClick={() => startEditing(item)}
                      >
                        Edit
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={isBusy}
                      onClick={() => handleDiscard(item.updateId)}
                    >
                      Discard
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
