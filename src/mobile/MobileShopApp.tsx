import React, { useEffect, useRef, useState } from 'react';
import { Lock, ShoppingBag } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR, t } from '../core/i18n';
import { ResilientImage } from '../components/ResilientImage';

export const MobileShopApp: React.FC<{
  onOpenCart: () => void;
  initialFilter?: 'all' | 'service' | 'product';
  searchSignal?: number;
}> = ({ onOpenCart, initialFilter = 'all', searchSignal = 0 }) => {
  const { catalog, language, cartCount, cartSubtotal, addToCart } = useApp();
  const [filter, setFilter] = useState<'all' | 'service' | 'product'>(initialFilter);
  const [search, setSearch] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    if (searchSignal > 0) {
      searchInputRef.current?.focus();
    }
  }, [searchSignal]);

  const items = catalog
    .filter((c) => {
      if (filter !== 'all' && c.type !== filter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => Number(b.inStock && b.stock > 0) - Number(a.inStock && a.stock > 0));

  const activeProductsCount = catalog.filter((c) => c.type === 'product' && c.inStock && c.stock > 0).length;

  return (
    <div className="space-y-4 px-4 pt-3 pb-24">
      <div className="flex items-center gap-1 rounded-2xl bg-[#DCE7D6] p-1">
        {(
          [
            { id: 'all', label: t(language, 'filterAll') },
            { id: 'service', label: t(language, 'filterService') },
            { id: 'product', label: t(language, 'filterProduct') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`h-10 flex-1 rounded-xl text-xs font-semibold transition-colors ${
              filter === tab.id ? 'bg-[#14532D] text-white shadow-xs' : 'text-[#2E4B38]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <input
        ref={searchInputRef}
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search physiotherapy or products..."
        className="h-11 w-full rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] px-4 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
      />

      {filter !== 'service' && (
        <div className="rounded-2xl border border-[#C7D7C0] bg-[#E9F0E4] px-3.5 py-2 text-[11px] font-medium text-[#14532D]">
          {activeProductsCount === 1
            ? '1 herbal product is live for sale right now (pay via QR/UPI + UTR for Admin approval). More products coming soon.'
            : `${activeProductsCount} products live for sale · Manual QR/UPI & UTR approval by Admin.`}
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const title = language === 'hi' && item.titleHi ? item.titleHi : item.title;
          const subtitle = language === 'hi' && item.subtitleHi ? item.subtitleHi : item.subtitle;
          const isService = item.type === 'service';
          const isAvailable = item.inStock && item.stock > 0;
          const showActiveCard = isService || isAvailable;
          return (
            <div
              key={item.id}
              className={`flex gap-3.5 rounded-2xl border p-3 ${
                showActiveCard
                  ? 'border-[#C7D7C0] bg-[#F7FAF3]'
                  : 'border-[#D4DED0] bg-[#EEF2EB] opacity-80'
              }`}
            >
              <div
                className={`relative h-24 w-24 shrink-0 overflow-hidden rounded-xl ${
                  item.imageUrl.includes('complete_joint_care_kit') ? 'bg-[#FAF6EA]' : 'bg-[#E6EDE0]'
                }`}
              >
                <ResilientImage
                  src={item.imageUrl}
                  alt={title}
                  fallbackTitle={title}
                  className={`h-full w-full ${
                    item.imageUrl.includes('complete_joint_care_kit') ? 'object-contain p-1' : 'object-cover'
                  } ${showActiveCard ? '' : 'grayscale-[45%]'}`}
                />
                {item.type === 'product' && (
                  <span
                    className={`absolute top-1 left-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      isAvailable ? 'bg-[#145A1A] text-[#FACC15]' : 'bg-[#1F2937]/85 text-white'
                    }`}
                  >
                    {isAvailable ? 'Live' : 'Soon'}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <p className="text-[11px] text-[#43594A]">
                    {item.category} ·{' '}
                    <span className="font-mono text-[#166534]">+{formatINR(item.directCommission)} Comm.</span>
                  </p>
                  <h3 className="truncate text-sm font-bold text-[#0F2417]">{title}</h3>
                  <p className="mt-0.5 line-clamp-2 text-xs text-[#43594A]">{subtitle}</p>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#0F2417] tabular-nums">
                    {formatINR(item.price)}
                  </span>
                  {isService ? (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      title={
                        language === 'hi'
                          ? 'क्लिनिक स्लॉट बुकिंग अभी बंद है'
                          : 'Clinic slot booking is currently paused'
                      }
                      className="h-10 cursor-not-allowed rounded-xl border border-[#D4DDD0] bg-[#EDF1EB] px-3.5 text-xs font-medium text-[#6B7280] whitespace-nowrap shrink-0"
                    >
                      {t(language, 'bookSession')}
                    </button>
                  ) : isAvailable ? (
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="h-10 rounded-xl bg-[#14532D] px-3.5 text-xs font-semibold text-white active:scale-[0.97]"
                    >
                      {t(language, 'addToCart')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex h-10 cursor-not-allowed items-center gap-1 rounded-xl border border-[#CBD5C6] bg-[#DDE4DA] px-3 text-[11px] font-semibold text-[#5B665D]"
                    >
                      <Lock className="h-3 w-3" />
                      Coming Soon
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {cartCount > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-30 px-4 pb-2">
          <button
            type="button"
            onClick={onOpenCart}
            className="flex h-12 w-full items-center justify-between rounded-2xl bg-[#0B311A] px-4 text-sm font-semibold text-white shadow-lg active:scale-[0.98]"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#EAB308]" />
              {cartCount} item{cartCount > 1 ? 's' : ''} in bag
            </span>
            <span className="font-mono text-[#FACC15]">{formatINR(cartSubtotal)} →</span>
          </button>
        </div>
      )}
    </div>
  );
};
