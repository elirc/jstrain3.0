import Navbar from './Navbar.jsx';
import { useFeatureFlag } from '../../flags/useFeatureFlag.js';
import FeatureGate from '../../flags/FeatureGate.jsx';

export default function Layout({ children }) {
  const darkMode = useFeatureFlag('dark-mode');

  return (
    <div className={`app-layout ${darkMode ? 'dark' : ''}`}>
      <Navbar />
      <FeatureGate flag="promo-banner">
        <div className="promo-banner">
          Limited Time Offer: Free shipping on orders over $50!
        </div>
      </FeatureGate>
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}
