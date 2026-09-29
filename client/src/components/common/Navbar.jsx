import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useFeatureFlag } from '../../flags/useFeatureFlag.js';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const darkMode = useFeatureFlag('dark-mode');

  return (
    <nav className={`navbar ${darkMode ? 'dark' : ''}`}>
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand">FlagShop</Link>
        <div className="navbar-links">
          <Link to="/">Products</Link>
          {user && (
            <>
              <Link to="/cart" className="cart-link">
                Cart{itemCount > 0 && <span className="cart-badge">{itemCount}</span>}
              </Link>
              <Link to="/orders">Orders</Link>
              <Link to="/admin">Admin</Link>
              <span className="navbar-user">{user.name}</span>
              <button onClick={logout} className="btn-link">Logout</button>
            </>
          )}
          {!user && (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
