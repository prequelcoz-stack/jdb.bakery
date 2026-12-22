import { useEffect, useState } from 'react';
import { CakeSlice, PauseCircle, Search, ShoppingBag, X } from 'lucide-react';
import {
  MENU_CATEGORIES,
  MENU_ITEMS,
  MenuCategoryId,
  MenuItemData,
  getWhatsAppUrl,
} from '../data/bakeryData';
import { useCustomization } from '../context/CustomizationContext';
import { useOrderCart } from '../context/OrderCartContext';
import { WhatsAppIcon } from './BrandIcons';
import { Reveal } from './Reveal';
import { UploadSlot } from './UploadSlot';
import { type StoreProduct } from '../types/product';

function StoreProductCard({ product }: { product: StoreProduct }) {
  const { addToCart, storeSettings } = useOrderCart();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [product.imageUrl]);

  const waHref = getWhatsAppUrl(
    `Hello JDB Bakery and Fruits Stall! I would like to know more about ${product.title} (${product.price}).`,
  );

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#E6D9C6] bg-[#FFFFFF] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgba(44,26,18,0.28)]">
      <div className="p-2.5 pb-0">
        <div className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-[#F3EADF] flex items-center justify-center">
          {!imgFailed && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.title}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
            />
          ) : (
            <CakeSlice className="h-10 w-10 text-[#9A7B5F]" aria-hidden="true" />
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-3.5">
        <h4 className="font-display text-lg font-semibold leading-snug text-[#2C1A12]">
          {product.title}
        </h4>
        {product.description && (
          <p className="mt-1.5 text-sm leading-relaxed text-[#6B4E3D] line-clamp-3">
            {product.description}
          </p>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 border-t border-[#F1E8DA] pt-3.5">
            <span className="text-base font-semibold tabular-nums text-[#2C1A12]">
              {product.price}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Ask about ${product.title} on WhatsApp`}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg bg-[#F4ECE1] text-[#1D7A43] transition-colors hover:bg-[#1D7A43] hover:text-[#FFFFFF]"
              >
                <WhatsAppIcon className="h-4 w-4" />
              </a>
              <button
                type="button"
                disabled={!storeSettings.isDelivering}
                onClick={() =>
                  addToCart({
                    id: `prod_${product.id}`,
                    title: product.title,
                    priceLabel: product.price,
                    imageUrl: product.imageUrl,
                  })
                }
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#2C1A12] px-3 py-1.5 text-xs font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:cursor-not-allowed disabled:bg-[#CBBBA8] whitespace-nowrap"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-[#E2AD3B]" aria-hidden="true" />
                <span>{storeSettings.isDelivering ? 'Order' : 'Paused'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

type FilterValue = 'all' | MenuCategoryId;

function getMenuIconKind(item: MenuItemData) {
  switch (item.id) {
    case 'cakes':
    case 'pastries':
    case 'cupcakes':
      return 'cake';
    default:
      return 'gallery';
  }
}

function MenuCard({ item }: { item: MenuItemData }) {
  const { getPrice, getImage } = useCustomization();
  const { addToCart, storeSettings } = useOrderCart();

  const savedPrice = getPrice(item.id).trim();
  const categoryLabel =
    MENU_CATEGORIES.find((c) => c.id === item.category)?.label ?? 'Menu Item';
  const waHref = getWhatsAppUrl(
    `Hello JDB Bakery and Fruits Stall! I would like to know about the availability and price of ${item.name}.`,
  );

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#E6D9C6] bg-[#FFFFFF] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgba(44,26,18,0.28)]">
      <div className="p-2.5 pb-0">
        <UploadSlot
          slotId={item.id}
          label={item.name}
          folderPath={item.folderPath}
          fallbackImage={item.defaultImage}
          objectPosition={item.objectPosition}
          aspectClass="aspect-[4/3]"
          roundedClass="rounded-xl"
          iconKind={getMenuIconKind(item)}
          subtitle="Photo coming soon"
        />
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-3.5">
        <p className="text-xs font-medium text-[#866957]">{categoryLabel}</p>
        <h4 className="mt-1 font-display text-lg font-semibold leading-snug text-[#2C1A12]">
          {item.name}
        </h4>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 pt-3.5 border-t border-[#F1E8DA]">
            <span
              className={`text-sm tabular-nums truncate ${
                savedPrice ? 'font-semibold text-[#2C1A12]' : 'text-[#866957]'
              }`}
            >
              {savedPrice || 'Price on request'}
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Ask about ${item.name} on WhatsApp`}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg bg-[#F4ECE1] text-[#1D7A43] transition-colors hover:bg-[#1D7A43] hover:text-[#FFFFFF]"
              >
                <WhatsAppIcon className="h-4 w-4" />
              </a>
              <button
                type="button"
                disabled={!storeSettings.isDelivering}
                onClick={() =>
                  addToCart({
                    id: `menu_${item.id}`,
                    title: item.name,
                    priceLabel: savedPrice || 'Price on request',
                    imageUrl: getImage(item.id) || item.defaultImage || null,
                  })
                }
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#2C1A12] px-3 py-1.5 text-xs font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:cursor-not-allowed disabled:bg-[#CBBBA8] whitespace-nowrap"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-[#E2AD3B]" aria-hidden="true" />
                <span>{storeSettings.isDelivering ? 'Order' : 'Paused'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function MenuSection({ products }: { products: StoreProduct[] }) {
  const [selectedCategory, setSelectedCategory] = useState<FilterValue>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const { storeSettings } = useOrderCart();

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredProducts = normalizedQuery
    ? products.filter(
        (p) =>
          p.title.toLowerCase().includes(normalizedQuery) ||
          (p.description && p.description.toLowerCase().includes(normalizedQuery)) ||
          p.price.toLowerCase().includes(normalizedQuery),
      )
    : products;

  const visibleCategories =
    selectedCategory === 'all'
      ? MENU_CATEGORIES
      : MENU_CATEGORIES.filter((cat) => cat.id === selectedCategory);

  const filteredCategoriesWithItems = visibleCategories
    .map((category) => {
      const items = MENU_ITEMS.filter((item) => {
        if (item.category !== category.id) return false;
        if (!normalizedQuery) return true;
        return (
          item.name.toLowerCase().includes(normalizedQuery) ||
          category.label.toLowerCase().includes(normalizedQuery)
        );
      });
      return { category, items };
    })
    .filter(({ items }) => items.length > 0);

  const totalMatches =
    filteredProducts.length +
    filteredCategoriesWithItems.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <section id="menu" className="bg-[#F3EADF] py-20 sm:py-28">
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16">
        <Reveal>
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="text-sm font-medium tracking-wide text-[#9A6E1C]">Our Menu</p>
              <h2
                className="mt-2 font-display font-bold leading-tight text-[#2C1A12]"
                style={{ fontSize: 'clamp(2rem, 3.4vw, 2.85rem)' }}
              >
                Explore Our Delicious Menu
              </h2>
              <p className="mt-3 text-base text-[#573A2B] sm:text-lg">
                Something delicious for every craving!
              </p>
            </div>
          </div>

          <div className="mt-7 max-w-xl">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#866957]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cakes, pastries, cupcakes, or products..."
                aria-label="Search menu products"
                className="min-h-[48px] w-full rounded-xl border border-[#D8C5AA] bg-[#FFFFFF] py-3 pl-11 pr-11 text-sm text-[#2C1A12] shadow-sm placeholder:text-[#9A806E] transition-colors focus:border-[#C89020] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#866957] transition-colors hover:bg-[#F3EADF] hover:text-[#2C1A12]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            {normalizedQuery && (
              <p className="mt-2 text-xs font-medium text-[#6B4E3D]" aria-live="polite">
                {totalMatches === 0
                  ? `No products found for "${searchQuery.trim()}".`
                  : `Showing ${totalMatches} ${totalMatches === 1 ? 'product' : 'products'} for "${searchQuery.trim()}"`}
              </p>
            )}
          </div>
        </Reveal>

        {!storeSettings.isDelivering && (
          <div
            role="alert"
            className="mt-8 flex flex-col gap-3 rounded-2xl border border-[#DFB99B] bg-[#FFF4E8] px-5 py-4 text-[#7A3F13] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
              <div>
                <p className="font-display text-lg font-bold text-[#6E350E]">
                  Temporarily Not Delivering
                </p>
                <p className="mt-0.5 text-sm text-[#7A3F13]">
                  {storeSettings.unavailableMessage}
                </p>
              </div>
            </div>
            <a
              href={getWhatsAppUrl('Hello JDB Bakery and Fruits Stall! When will delivery resume?')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#2C1A12] px-4 py-2 text-xs font-semibold text-[#FAF6F0] hover:bg-[#43291D] whitespace-nowrap"
            >
              <WhatsAppIcon className="h-4 w-4 text-[#E2AD3B]" />
              <span>Ask on WhatsApp</span>
            </a>
          </div>
        )}

        {/* Interactive Category Filter Bar (shown when multiple categories exist) */}
        {MENU_CATEGORIES.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter menu categories"
            className="mt-10 flex flex-wrap items-center gap-2 border-b border-[#E2D3BC] pb-4"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[42px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-[#2C1A12] text-[#FAF6F0]'
                  : 'bg-[#FAF6F0] text-[#43291D] hover:bg-[#E8DAC5]'
              }`}
            >
              All Items
            </button>

            {MENU_CATEGORIES.map((category) => {
              const active = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`min-h-[42px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2C1A12] text-[#FAF6F0]'
                      : 'bg-[#FAF6F0] text-[#43291D] hover:bg-[#E8DAC5]'
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Live Products uploaded via Admin Portal (stored in Firebase) */}
        {filteredProducts.length > 0 && (
          <div className="mt-12">
            <div className="mb-7 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#2C1A12]">
                  Featured Products
                </h3>
                <p className="mt-1 text-sm text-[#6B4E3D]">
                  Latest freshly added items from JDB Bakery and Fruits Stall.
                </p>
              </div>
              <p className="text-xs font-medium tabular-nums text-[#866957]">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((product) => (
                <StoreProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        )}

        {/* Menu Category Groups */}
        {filteredCategoriesWithItems.length > 0 && (
          <div className="mt-12 space-y-16">
            {filteredCategoriesWithItems.map(({ category, items }) => (
              <div key={category.id}>
                <div className="mb-7 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#2C1A12]">
                      {category.label}
                    </h3>
                    <p className="mt-1 text-sm text-[#6B4E3D]">{category.description}</p>
                  </div>
                  <p className="text-xs font-medium tabular-nums text-[#866957]">
                    {items.length} {items.length === 1 ? 'item' : 'items'}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <MenuCard key={item.id} item={item} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {normalizedQuery && totalMatches === 0 && (
          <div className="mt-12 rounded-2xl border border-[#E2D3BC] bg-[#FAF6F0] px-6 py-12 text-center">
            <Search className="mx-auto h-8 w-8 text-[#9A806E]" aria-hidden="true" />
            <p className="mt-3 font-display text-xl font-semibold text-[#2C1A12]">
              No matching products found
            </p>
            <p className="mt-1.5 text-sm text-[#6B4E3D]">
              Try searching for a different name like cakes, pastries, or cupcakes.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#2C1A12] px-5 py-2 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D]"
            >
              Clear Search
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
