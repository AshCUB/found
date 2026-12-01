import { useEffect, useState } from 'react';
import { deskDecorations, isDecorationOwned } from '../../data/deskDecor';
import PurchasePanel from './PurchasePanel';
import './DecorShop.css';

const BASE = import.meta.env.BASE_URL;
const categories = [...new Set(deskDecorations.map((decoration) => decoration.category))];
const crateStyle = { borderImageSource: `url(${BASE}images/crate.webp)` };

// Mirrors the clamp() sizes in DecorShop.css, so we know how many items fit in a crate's height.
const clampPx = (min, value, max) => Math.min(max, Math.max(min, value));

function useViewportHeight() {
  const [height, setHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const handleResize = () => setHeight(window.innerHeight);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return height;
}

// The decoration shop: one crate per category on the grass, scrolling sideways. Only decorations the user doesn't
// own yet are shown, so bought ones disappear from their crate.
export default function DecorShop({ ownedDecor = [], points, onPurchase, onClose }) {
  const [confirming, setConfirming] = useState(null);
  const [purchase, setPurchase] = useState({ buying: false, error: null });
  const viewportHeight = useViewportHeight();
  const balance = points ? points.earned - points.spent : 0;

  const tileSize = clampPx(64, viewportHeight * 0.13, 120);
  const gap = clampPx(8, viewportHeight * 0.016, 16);
  const chrome = 2 * (clampPx(16, viewportHeight * 0.04, 40) + clampPx(14, viewportHeight * 0.026, 26) + clampPx(8, viewportHeight * 0.016, 16));
  const rowsThatFit = Math.max(1, Math.floor((viewportHeight - chrome + gap) / (tileSize + gap)));

  const crates = categories
    .map((category) => ({
      category,
      items: deskDecorations.filter((decoration) => decoration.category === category && !isDecorationOwned(decoration, ownedDecor)),
    }))
    .filter((crate) => crate.items.length > 0);

  const openPurchase = (decoration) => {
    if (purchase.buying) return;
    setConfirming(decoration);
    setPurchase({ buying: false, error: null });
  };

  const closePurchase = () => {
    if (!purchase.buying) setConfirming(null);
  };

  const buyDecoration = async (decoration) => {
    if (purchase.buying || balance < decoration.price) return;
    setPurchase({ buying: true, error: null });
    try {
      await onPurchase(decoration);
      setPurchase({ buying: false, error: null });
      setConfirming(null);
    } catch (error) {
      console.error('Error buying decoration:', error.cause ?? error);
      setPurchase({ buying: false, error: error.message });
    }
  };

  return (
    <div
      className="decor-shop animate-fade-in"
      style={{ backgroundImage: `url(${BASE}images/grass-background.jpg)`, '--tile-size': `${tileSize}px` }}
    >
      <button type="button" onClick={onClose} className="decor-shop__back" aria-label="Back">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      <div className="decor-shop__row">
        {crates.map(({ category, items }) => {
          const columns = Math.ceil(items.length / rowsThatFit);
          const rows = Math.ceil(items.length / columns);
          return (
            <section key={category} className="decor-shop__crate" style={crateStyle} aria-label={category}>
              <div className="decor-shop__grid" style={{ gridTemplateRows: `repeat(${rows}, var(--tile-size))` }}>
                {items.map((decoration) => (
                  <button
                    key={decoration.id}
                    type="button"
                    onClick={() => openPurchase(decoration)}
                    className="decor-shop__item"
                    aria-label={`${decoration.name}, ${decoration.price} points`}
                  >
                    <img src={decoration.image} alt="" loading="lazy" decoding="async" draggable="false" />
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {confirming && (
        <PurchasePanel
          decoration={confirming}
          balance={balance}
          buying={purchase.buying}
          error={purchase.error}
          onBuy={() => buyDecoration(confirming)}
          onClose={closePurchase}
        />
      )}
    </div>
  );
}
