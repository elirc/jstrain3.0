import { useState, useEffect } from 'react';
import { api } from '../../services/api.js';
import { useFlags } from '../../flags/FeatureFlagProvider.jsx';

export default function KillSwitchPanel() {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const { refreshFlags } = useFlags();

  useEffect(() => {
    fetchFlags();
  }, []);

  async function fetchFlags() {
    setLoading(true);
    try {
      const data = await api.get('/flags');
      setFlags(data);
    } catch {
      setFlags([]);
    } finally {
      setLoading(false);
    }
  }

  async function activateKillSwitch(flag) {
    await api.post(`/flags/${flag.id}/kill`);
    fetchFlags();
    refreshFlags();
  }

  async function deactivateKillSwitch(flag) {
    await api.delete(`/flags/${flag.id}/kill`);
    fetchFlags();
    refreshFlags();
  }

  if (loading) return <p>Loading...</p>;

  return (
    <div className="kill-switch-panel">
      <h2>Kill Switches</h2>
      <p className="panel-description">
        Kill switches immediately disable a feature for ALL users, overriding all other flag settings.
      </p>

      <div className="kill-switch-grid">
        {flags.map((flag) => (
          <div key={flag.id} className={`kill-switch-card ${flag.kill_switch ? 'killed' : ''}`}>
            <div className="kill-switch-info">
              <h3>{flag.name}</h3>
              <code>{flag.key}</code>
              <span className={`status-indicator ${flag.kill_switch ? 'killed' : flag.enabled ? 'active' : 'inactive'}`}>
                {flag.kill_switch ? 'KILLED' : flag.enabled ? 'Active' : 'Inactive'}
              </span>
            </div>
            {flag.kill_switch ? (
              <button
                onClick={() => deactivateKillSwitch(flag)}
                className="btn btn-primary kill-btn"
              >
                Restore
              </button>
            ) : (
              <button
                onClick={() => activateKillSwitch(flag)}
                className="btn btn-danger kill-btn"
              >
                Kill
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
