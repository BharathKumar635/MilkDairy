import { Link } from 'react-router-dom';
import Card from '../components/common/Card.jsx';

export default function NotFoundPage() {
  return (
    <Card title="Page Not Found">
      <p className="card-description" style={{ marginBottom: '16px' }}>
        The requested route does not exist in the Phase 1 foundation.
      </p>
      <Link to="/" className="btn btn-primary">
        Return to Overview
      </Link>
    </Card>
  );
}
