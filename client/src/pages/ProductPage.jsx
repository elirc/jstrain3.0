import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useExperiment } from '../flags/useExperiment.js';
import FeatureGate from '../flags/FeatureGate.jsx';

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const [product, setProduct] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const { variant: recVariant, trackEvent } = useExperiment('recommendation-algo');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get(`/products/${id}`),
      api.get('/products'),
    ])
      .then(([prod, all]) => {
        setProduct(prod);
        setAllProducts(all);
      })
      .catch(() => navigate('/'))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading || !product) return <p>Loading...</p>;

  // Recommendation logic based on experiment variant
  function getRecommendations() {
    const others = allProducts.filter((p) => p.id !== product.id);
    if (recVariant === 'collaborative') {
      // Simulate collaborative filtering: same category, sorted by price similarity
      return others
        .filter((p) => p.category === product.category)
        .sort((a, b) => Math.abs(a.price - product.price) - Math.abs(b.price - product.price))
        .slice(0, 4);
    } else if (recVariant === 'trending') {
      // Simulate trending: highest stock (most popular)
      return [...others].sort((a, b) => b.stock - a.stock).slice(0, 4);
    }
    // Control: random selection from same category
    return others.filter((p) => p.category === product.category).slice(0, 4);
  }

  const recommendations = getRecommendations();

  function handleAddToCart() {
    addToCart(product.id);
  }

  function handleRecClick(recProduct) {
    trackEvent('click', { productId: recProduct.id });
    navigate(`/products/${recProduct.id}`);
  }

  return (
    <div className="product-page">
      <div className="product-detail">
        <div className="product-detail-image">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} />
          ) : (
            <div className="product-placeholder large">{product.category}</div>
          )}
        </div>
        <div className="product-detail-info">
          <h1>{product.name}</h1>
          <p className="product-category">{product.category}</p>
          <p className="product-price">${product.price.toFixed(2)}</p>
          <p className="product-description">{product.description}</p>
          <p className="product-stock">
            {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
          </p>
          {user && product.stock > 0 && (
            <div className="product-actions">
              <button onClick={handleAddToCart} className="btn btn-primary btn-lg">
                Add to Cart
              </button>
              <FeatureGate flag="express-checkout">
                <button onClick={handleAddToCart} className="btn btn-accent btn-lg">
                  Buy Now
                </button>
              </FeatureGate>
            </div>
          )}
        </div>
      </div>

      {recommendations.length > 0 && (
        <div className="recommendations">
          <h3>
            {recVariant === 'collaborative' && 'Customers Also Bought'}
            {recVariant === 'trending' && 'Trending Now'}
            {(!recVariant || recVariant === 'control') && 'You May Also Like'}
          </h3>
          <div className="rec-grid">
            {recommendations.map((rec) => (
              <div key={rec.id} className="rec-card" onClick={() => handleRecClick(rec)}>
                <div className="product-placeholder small">{rec.category}</div>
                <p>{rec.name}</p>
                <p className="product-price">${rec.price.toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
