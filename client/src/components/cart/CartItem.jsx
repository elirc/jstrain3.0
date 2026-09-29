import { useCart } from '../../context/CartContext.jsx';

export default function CartItem({ item }) {
  const { updateQuantity, removeItem } = useCart();

  return (
    <div className="cart-item">
      <div className="cart-item-image">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} />
        ) : (
          <div className="product-placeholder small">Item</div>
        )}
      </div>
      <div className="cart-item-info">
        <h4>{item.name}</h4>
        <p className="product-price">${item.price.toFixed(2)}</p>
      </div>
      <div className="cart-item-controls">
        <button
          onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}
          disabled={item.quantity <= 1}
          className="btn btn-sm"
        >
          -
        </button>
        <span className="cart-quantity">{item.quantity}</span>
        <button
          onClick={() => updateQuantity(item.id, item.quantity + 1)}
          className="btn btn-sm"
        >
          +
        </button>
      </div>
      <div className="cart-item-total">
        ${(item.price * item.quantity).toFixed(2)}
      </div>
      <button onClick={() => removeItem(item.id)} className="btn btn-danger btn-sm">
        Remove
      </button>
    </div>
  );
}
