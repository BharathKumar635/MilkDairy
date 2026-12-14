import { useEffect, useState } from 'react';
import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { MilkProductsIcon, SearchIcon } from '../components/common/Icons.jsx';
import { fetchMilkProducts, resolveMediaUrl } from '../services/api.js';

function formatDate(dateValue) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
}

function formatPrice(price) {
  if (price === null || price === undefined || price === '') return '—';
  return `₹${Number(price).toLocaleString()}`;
}

export default function MilkProductsPage() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadMilkProducts = async (query = search) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMilkProducts(query);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to load milk products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMilkProducts(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-heading">Approved Milk Products</h2>
          <p className="page-subheading">
            Fresh dairy and milk products approved by the owner. New products submitted by Claude are reviewed in Updates.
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
            onClick={() => loadMilkProducts(search)}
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
          placeholder="Search by product name or product ID (e.g. MPD-...)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search milk products"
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
          <span>Could not load milk products: {error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadMilkProducts(search)}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-text">Loading approved milk products...</p>
          </div>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <div className="empty-state">
            <p className="empty-state-title">No approved milk products found</p>
            <p className="empty-state-text">
              {search.trim()
                ? 'No milk products match your search query.'
                : 'Milk products submitted by Claude appear in Updates and move here after owner approval.'}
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
                    alt={product.productName || 'Milk Product'}
                  />
                ) : (
                  <div className="entity-card-media-placeholder">
                    <MilkProductsIcon size={28} />
                    <span>No Image Uploaded</span>
                  </div>
                )}
              </div>

              <div className="entity-card-body">
                <div className="entity-card-top">
                  <span className="id-badge">{product.productId}</span>
                  <StatusBadge tone="success" label="Approved" />
                </div>

                <h3 className="entity-card-title">{product.productName || 'Unnamed Milk Product'}</h3>

                <ul className="entity-card-meta-list">
                  {product.productBrand && (
                    <li className="entity-card-meta-item">
                      <span className="entity-card-meta-label">Brand</span>
                      <span className="entity-card-meta-value">{product.productBrand}</span>
                    </li>
                  )}
                  {product.weight && (
                    <li className="entity-card-meta-item">
                      <span className="entity-card-meta-label">Quantity / Weight</span>
                      <span className="entity-card-meta-value">{product.weight}</span>
                    </li>
                  )}
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Manufacturing Date (MFD)</span>
                    <span className="entity-card-meta-value">
                      {formatDate(product.manufacturingDate)}
                    </span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Expiry Date (EXP)</span>
                    <span className="entity-card-meta-value">
                      {formatDate(product.expiryDate)}
                    </span>
                  </li>
                  <li className="entity-card-meta-item">
                    <span className="entity-card-meta-label">Price</span>
                    <span className="entity-card-meta-value">{formatPrice(product.price)}</span>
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
