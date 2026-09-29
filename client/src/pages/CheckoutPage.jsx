import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import FeatureGate from '../flags/FeatureGate.jsx';
import ClassicCheckout from '../components/checkout/ClassicCheckout.jsx';
import NewCheckout from '../components/checkout/NewCheckout.jsx';

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items } = useCart();

  if (!user) {
    return (
      <div className="checkout-page">
        <h1>Checkout</h1>
        <p>Please <Link to="/login">login</Link> to checkout.</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="checkout-page">
        <h1>Checkout</h1>
        <p>Your cart is empty. <Link to="/">Browse products</Link></p>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <FeatureGate flag="new-checkout-ui" fallback={<ClassicCheckout />}>
        <NewCheckout />
      </FeatureGate>
    </div>
  );
}
