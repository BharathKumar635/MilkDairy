import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';

export default function FeedProductsPage() {
  return (
    <div>
      <div className="page-header">
        <h2 className="page-heading">Feed &amp; Products</h2>
        <p className="page-subheading">
          Dairy feed and supplement products section for Milk Dairy.
        </p>
      </div>

      <Card
        title="Feed & Products Overview"
        badge={<StatusBadge tone="neutral" label="Upcoming Phase" />}
      >
        <div className="empty-state">
          <p className="empty-state-title">Feed &amp; Products management is scheduled for an upcoming phase</p>
          <p className="empty-state-text">
            This section is prepared in the navigation layout and will support feed and supplement workflows once specified.
          </p>
        </div>
      </Card>
    </div>
  );
}
