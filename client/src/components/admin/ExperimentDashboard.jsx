import { useState, useEffect } from 'react';
import { api } from '../../services/api.js';

export default function ExperimentDashboard() {
  const [experiments, setExperiments] = useState([]);
  const [selectedExp, setSelectedExp] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchExperiments();
  }, []);

  async function fetchExperiments() {
    setLoading(true);
    try {
      const data = await api.get('/experiments');
      setExperiments(data);
    } catch {
      setExperiments([]);
    } finally {
      setLoading(false);
    }
  }

  async function viewResults(exp) {
    setSelectedExp(exp.id);
    try {
      const data = await api.get(`/experiments/${exp.id}`);
      setResults(data);
    } catch {
      setResults(null);
    }
  }

  async function updateStatus(exp, status) {
    await api.patch(`/experiments/${exp.id}`, { status });
    fetchExperiments();
    if (selectedExp === exp.id) viewResults(exp);
  }

  if (loading) return <p>Loading experiments...</p>;

  return (
    <div className="experiment-dashboard">
      <h2>Experiments</h2>

      <div className="experiments-list">
        {experiments.map((exp) => (
          <div key={exp.id} className={`experiment-card status-${exp.status}`}>
            <div className="experiment-header">
              <div>
                <h3>{exp.name}</h3>
                <code>{exp.key}</code>
              </div>
              <span className={`status-badge ${exp.status}`}>{exp.status}</span>
            </div>
            {exp.description && <p>{exp.description}</p>}
            <div className="experiment-variants">
              {exp.variants?.map((v) => (
                <span key={v.id} className="variant-badge">
                  {v.name}: {v.traffic_percentage}%
                </span>
              ))}
            </div>
            <div className="experiment-actions">
              {exp.status === 'draft' && (
                <button onClick={() => updateStatus(exp, 'running')} className="btn btn-primary btn-sm">
                  Start
                </button>
              )}
              {exp.status === 'running' && (
                <button onClick={() => updateStatus(exp, 'concluded')} className="btn btn-danger btn-sm">
                  Conclude
                </button>
              )}
              <button onClick={() => viewResults(exp)} className="btn btn-sm">
                View Results
              </button>
            </div>

            {selectedExp === exp.id && results && (
              <div className="experiment-results">
                <h4>Results</h4>
                <table className="results-table">
                  <thead>
                    <tr>
                      <th>Variant</th>
                      <th>Assignments</th>
                      <th>Conversions</th>
                      <th>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.results?.map((r) => (
                      <tr key={r.variantId}>
                        <td>{r.variantName}</td>
                        <td>{r.assignments}</td>
                        <td>{r.conversions}</td>
                        <td>{(r.conversionRate * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {results.significance?.length > 0 && (
                  <div className="significance-results">
                    <h4>Statistical Significance</h4>
                    {results.significance.map((s) => (
                      <div key={s.variantKey} className={`sig-result ${s.significant ? 'significant' : ''}`}>
                        <span>{s.variantKey}</span>
                        <span>Chi-squared: {s.chiSquared.toFixed(3)}</span>
                        <span>{s.significant ? 'Significant (p < 0.05)' : 'Not significant'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
