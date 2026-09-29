import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';
import { api } from '../../services/api.js';

export default function NewCheckout() {
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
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
    <div className="checkout-new">
      <h2>Express Checkout</h2>
      <div className="checkout-steps">
        <div className={`step ${step >= 1 ? 'active' : ''}`}>1. Review</div>
        <div className={`step ${step >= 2 ? 'active' : ''}`}>2. Confirm</div>
      </div>

      {step === 1 && (
        <div className="checkout-review">
          <div className="checkout-items-grid">
            {items.map((item) => (
              <div key={item.id} className="checkout-item-card">
                <strong>{item.name}</strong>
                <span>Qty: {item.quantity}</span>
                <span>${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="checkout-total">
            <strong>Total: ${total.toFixed(2)}</strong>
          </div>
          <button onClick={() => setStep(2)} className="btn btn-primary" disabled={items.length === 0}>
            Continue to Confirm
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="checkout-confirm">
          <p>Ready to place your order for <strong>${total.toFixed(2)}</strong>?</p>
          {error && <div className="error-msg">{error}</div>}
          <div className="checkout-actions">
            <button onClick={() => setStep(1)} className="btn">Back</button>
            <button
              onClick={handlePlaceOrder}
              disabled={placing}
              className="btn btn-primary btn-lg"
            >
              {placing ? 'Processing...' : 'Confirm & Pay'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
