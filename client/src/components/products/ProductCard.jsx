import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import FeatureGate from '../../flags/FeatureGate.jsx';

export default function ProductCard({ product }) {
  const { user } = useAuth();
  const { addToCart } = useCart();

  function handleAddToCart(e) {
    e.preventDefault();
    addToCart(product.id);
  }

  function handleExpressCheckout(e) {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product.id);
  }

  return (
    <Link to={`/products/${product.id}`} className="product-card">
      <div className="product-card-image">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} />
        ) : (
          <div className="product-placeholder">{product.category}</div>
        )}
      </div>
      <div className="product-card-body">
        <h3>{product.name}</h3>
        <p className="product-category">{product.category}</p>
        <p className="product-price">${product.price.toFixed(2)}</p>
        {product.stock <= 0 && <p className="out-of-stock">Out of Stock</p>}
        {user && product.stock > 0 && (
          <div className="product-card-actions">
            <button onClick={handleAddToCart} className="btn btn-primary">Add to Cart</button>
            <FeatureGate flag="express-checkout">
              <button onClick={handleExpressCheckout} className="btn btn-accent">Buy Now</button>
            </FeatureGate>
          </div>
        )}
      </div>
    </Link>
  );
}
