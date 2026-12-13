import { useEffect, useState } from 'react';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FeedProductsIcon } from '../components/common/Icons.jsx';
import { fetchFeedProducts, resolveMediaUrl } from '../services/api.js';

function formatPrice(price) {
  if (price === null || price === undefined || price === '') return '—';
  return `₹${Number(price).toLocaleString()}`;
}

function formatDate(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString();
}

export default function FeedProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFeedProducts();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to load cow products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-heading">Approved Cow Products</h2>
          <p className="page-subheading">
            Cow feed, supplements, and cattle products approved by the owner.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <StatusBadge
            tone="success"
            label={loading ? 'Loading...' : `${products.length} Approved`}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadProducts}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span>Could not load cow products: {error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadProducts}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-text">Loading approved cow products...</p>
          </div>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-title">No approved cow products yet</p>
            <p className="empty-state-text">
              Cow products submitted by Claude appear in Updates and move here after owner approval.
            </p>
          </div>
        </Card>
      ) : (
        <div className="entity-grid">
          {products.map((product) => (
            <article key={product._id || product.productId} className="entity-card">
              <div className="entity-card-media">
                {product.imageUrl ? (
                  <img
                    src={resolveMediaUrl(product.imageUrl)}
                    alt={product.productName || 'Product'}
                  />
                ) : (
                  <div className="entity-card-media-placeholder">
                    <FeedProductsIcon size={28} />
                    <span>No Image Uploaded</span>
                  </div>
                )}
              </div>

              <div className="entity-card-body">
                <div className="entity-card-top">
                  <span className="id-badge">{product.productId}</span>
                  <StatusBadge tone="success" label="Approved" />
                </div>

                <h3 className="entity-card-title">{product.productName || 'Unnamed Product'}</h3>

                <ul className="entity-card-meta-list">
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Brand Name</span>
                    <span className="entity-card-meta-value">{product.productBrand || '—'}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Price</span>
                    <span className="entity-card-meta-value">{formatPrice(product.price)}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Weight</span>
                    <span className="entity-card-meta-value">{product.weight || '—'}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Number of KGs</span>
                    <span className="entity-card-meta-value">
                      {product.numberOfKgs !== null && product.numberOfKgs !== undefined
                        ? `${product.numberOfKgs} kg`
                        : '—'}
                    </span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Manufacturing Date (MFD)</span>
                    <span className="entity-card-meta-value">{formatDate(product.manufacturingDate)}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Expiry Date (EXP)</span>
                    <span className="entity-card-meta-value">{formatDate(product.expiryDate)}</span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Number of Cages</span>
                    <span className="entity-card-meta-value">
                      {product.numberOfCages !== null && product.numberOfCages !== undefined
                        ? product.numberOfCages
                        : '—'}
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
