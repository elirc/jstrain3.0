import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';
import { api } from '../../services/api.js';

export default function ClassicCheckout() {
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  async function handlePlaceOrder() {
    setPlacing(true);
    setError('');
    try {
      await api.post('/orders');
      clearCart();
      navigate('/orders');
    } catch (err) {
      setError(err.message);
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="checkout-classic">
      <h2>Checkout</h2>
      <div className="checkout-summary">
        <h3>Order Summary</h3>
        {items.map((item) => (
          <div key={item.id} className="checkout-item">
            <span>{item.name} x {item.quantity}</span>
            <span>${(item.price * item.quantity).toFixed(2)}</span>
          </div>
        ))}
        <div className="checkout-total">
          <strong>Total: ${total.toFixed(2)}</strong>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <button
        onClick={handlePlaceOrder}
        disabled={placing || items.length === 0}
        className="btn btn-primary btn-lg"
      >
        {placing ? 'Placing Order...' : 'Place Order'}
      </button>
    </div>
  );
}
