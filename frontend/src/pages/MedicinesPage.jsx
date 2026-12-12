import Card from '../components/common/Card.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';

export default function MedicinesPage() {
  return (
    <div>
      <div className="page-header">
        <h2 className="page-heading">Medicines</h2>
        <p className="page-subheading">
          Veterinary medicines catalog section for Milk Dairy.
        </p>
      </div>

      <Card
        title="Medicines Overview"
        badge={<StatusBadge tone="neutral" label="Upcoming Phase" />}
      >
        <div className="empty-state">
          <p className="empty-state-title">Medicines management is scheduled for an upcoming phase</p>
          <p className="empty-state-text">
            This section is prepared in the navigation layout and will support medicine workflows once specified.
          </p>
        </div>
      </Card>
    </div>
  );
}
