import { useState, useEffect } from 'react';
import { api } from '../../services/api.js';

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/flags/audit-log')
      .then(setLogs)
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading audit log...</p>;

  return (
    <div className="audit-log">
      <h2>Audit Log</h2>
      <p className="panel-description">
        All feature flag changes are recorded here for transparency and debugging.
      </p>

      {logs.length === 0 ? (
        <p className="empty-state">No audit entries yet.</p>
      ) : (
        <div className="audit-timeline">
          {logs.map((log) => (
            <div key={log.id} className="audit-entry">
              <div className="audit-dot"></div>
              <div className="audit-content">
                <div className="audit-header">
                  <strong className={`audit-action action-${log.action}`}>{log.action}</strong>
                  <span className="audit-flag">{log.flag_name} ({log.flag_key})</span>
                </div>
                <div className="audit-details">
                  <span>by {log.changed_by}</span>
                  <span>{new Date(log.created_at).toLocaleString()}</span>
                </div>
                {log.old_value && (
                  <div className="audit-values">
                    <span className="audit-old">Old: {log.old_value}</span>
                    <span className="audit-new">New: {log.new_value}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
