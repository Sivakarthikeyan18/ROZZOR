import { ArrowLeft } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';

export function WishlistPage() {
  const { wishlist, products, navigate } = useRozzor();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <main className="relative overflow-x-clip">
      <section className="relative overflow-hidden border-b border-charcoal">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-7 pt-8 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted transition-colors hover:text-platinum cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
            Saved items
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-4xl">
            Wishlist
          </h1>
          <p className="mt-1.5 text-sm text-silver-muted tabular-nums">
            {savedProducts.length} {savedProducts.length === 1 ? 'saved product' : 'saved products'}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {savedProducts.length === 0 ? (
          <div className="editorial-card-surface mt-4 rounded-3xl p-14 text-center">
            <h2 className="font-display text-2xl font-semibold text-platinum">
              No saved items yet
            </h2>
            <p className="mt-2 text-sm text-silver-muted">
              Select the heart icon on any product card to save fabrics or garments for later comparison.
            </p>
            <button
              type="button"
              onClick={() => navigate('/catalog')}
              className="mt-6 rounded-xl bg-silver px-6 py-3 text-sm font-medium text-jet transition-colors hover:bg-platinum cursor-pointer"
            >
              Browse Catalogue
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {savedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
