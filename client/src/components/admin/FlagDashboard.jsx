import { useState, useEffect } from 'react';
import { api } from '../../services/api.js';

export default function FlagDashboard() {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingFlag, setEditingFlag] = useState(null);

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

  async function toggleFlag(flag) {
    await api.patch(`/flags/${flag.id}`, { enabled: !flag.enabled });
    fetchFlags();
  }

  async function updateRollout(flag, percentage) {
    await api.patch(`/flags/${flag.id}`, { rollout_percentage: parseInt(percentage) });
    fetchFlags();
  }

  async function handleCreateFlag(formData) {
    await api.post('/flags', formData);
    setShowCreate(false);
    fetchFlags();
  }

  async function handleUpdateFlag(id, formData) {
    await api.patch(`/flags/${id}`, formData);
    setEditingFlag(null);
    fetchFlags();
  }

  if (loading) return <p>Loading flags...</p>;

  return (
    <div className="flag-dashboard">
      <div className="dashboard-header">
        <h2>Feature Flags</h2>
        <button onClick={() => setShowCreate(!showCreate)} className="btn btn-primary">
          {showCreate ? 'Cancel' : 'Create Flag'}
        </button>
      </div>

      {showCreate && <FlagForm onSubmit={handleCreateFlag} />}

      <div className="flags-list">
        {flags.map((flag) => (
          <div key={flag.id} className={`flag-card ${flag.kill_switch ? 'killed' : flag.enabled ? 'enabled' : 'disabled'}`}>
            <div className="flag-card-header">
              <div>
                <h3>{flag.name}</h3>
                <code className="flag-key">{flag.key}</code>
                <span className="flag-type">{flag.flag_type}</span>
              </div>
              <div className="flag-controls">
                {flag.kill_switch && <span className="kill-badge">KILLED</span>}
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={!!flag.enabled}
                    onChange={() => toggleFlag(flag)}
                    disabled={!!flag.kill_switch}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
            </div>

            {flag.description && <p className="flag-description">{flag.description}</p>}

            {flag.flag_type === 'rollout' && (
              <div className="rollout-control">
                <label>Rollout: {flag.rollout_percentage}%</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={flag.rollout_percentage}
                  onChange={(e) => updateRollout(flag, e.target.value)}
                  disabled={!!flag.kill_switch}
                />
              </div>
            )}

            {flag.rules && flag.rules.length > 0 && (
              <div className="flag-rules">
                <h4>Rules</h4>
                {flag.rules.map((rule) => (
                  <span key={rule.id} className="rule-badge">
                    {rule.attribute} {rule.operator} {rule.value}
                  </span>
                ))}
              </div>
            )}

            <div className="flag-card-footer">
              <button onClick={() => setEditingFlag(editingFlag === flag.id ? null : flag.id)} className="btn btn-sm">
                {editingFlag === flag.id ? 'Cancel Edit' : 'Edit'}
              </button>
              <span className="flag-date">Updated: {new Date(flag.updated_at).toLocaleString()}</span>
            </div>

            {editingFlag === flag.id && (
              <FlagForm flag={flag} onSubmit={(data) => handleUpdateFlag(flag.id, data)} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function FlagForm({ flag, onSubmit }) {
  const [key, setKey] = useState(flag?.key || '');
  const [name, setName] = useState(flag?.name || '');
  const [description, setDescription] = useState(flag?.description || '');
  const [flagType, setFlagType] = useState(flag?.flag_type || 'boolean');
  const [enabled, setEnabled] = useState(flag?.enabled || false);
  const [rolloutPercentage, setRolloutPercentage] = useState(flag?.rollout_percentage || 0);
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    setError('');
    onSubmit({
      key,
      name,
      description,
      flag_type: flagType,
      enabled,
      rollout_percentage: rolloutPercentage,
    }).catch((err) => setError(err.message));
  }

  return (
    <form className="flag-form" onSubmit={handleSubmit}>
      {error && <div className="error-msg">{error}</div>}
      {!flag && (
        <label>
          Key
          <input type="text" value={key} onChange={(e) => setKey(e.target.value)} required placeholder="my-feature-flag" />
        </label>
      )}
      <label>
        Name
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label>
        Description
        <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label>
        Type
        <select value={flagType} onChange={(e) => setFlagType(e.target.value)}>
          <option value="boolean">Boolean</option>
          <option value="rollout">Gradual Rollout</option>
          <option value="experiment">Experiment</option>
          <option value="targeted">Targeted</option>
        </select>
      </label>
      <label className="toggle-label">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Enabled
      </label>
      {flagType === 'rollout' && (
        <label>
          Rollout Percentage: {rolloutPercentage}%
          <input
            type="range"
            min="0"
            max="100"
            value={rolloutPercentage}
            onChange={(e) => setRolloutPercentage(parseInt(e.target.value))}
          />
        </label>
      )}
      <button type="submit" className="btn btn-primary">{flag ? 'Update' : 'Create'} Flag</button>
    </form>
  );
}
