import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import FlagDashboard from '../components/admin/FlagDashboard.jsx';
import ExperimentDashboard from '../components/admin/ExperimentDashboard.jsx';
import KillSwitchPanel from '../components/admin/KillSwitchPanel.jsx';
import AuditLog from '../components/admin/AuditLog.jsx';

const TABS = [
  { key: 'flags', label: 'Feature Flags' },
  { key: 'experiments', label: 'Experiments' },
  { key: 'kill-switches', label: 'Kill Switches' },
  { key: 'audit-log', label: 'Audit Log' },
];

export default function AdminPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('flags');

  if (!user) {
    return (
      <div className="admin-page">
        <h1>Admin Dashboard</h1>
        <p>Please <Link to="/login">login</Link> to access the admin dashboard.</p>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <h1>Admin Dashboard</h1>
      <div className="admin-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="admin-content">
        {activeTab === 'flags' && <FlagDashboard />}
        {activeTab === 'experiments' && <ExperimentDashboard />}
        {activeTab === 'kill-switches' && <KillSwitchPanel />}
        {activeTab === 'audit-log' && <AuditLog />}
      </div>
    </div>
  );
}
