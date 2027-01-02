import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PortalShell } from '../components/PortalShell.tsx';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  CATEGORY_LABELS,
  formatInr,
  isPromotionLive,
  ORDER_STATUS_LABELS,
  ROLE_LABELS,
  STAFF_PERMISSION_LABELS,
  type AuditLogEntry,
  type CategorySlug,
  type CeoCustomerSummary,
  type EmailNotificationRecord,
  type HeroBanner,
  type HomeCollection,
  type Order,
  type OrderStatus,
  type PortalRole,
  type Product,
  type Promotion,
  type Shop,
  type SiteSettings,
  type StaffPermission,
  type SupabaseReadinessStatus,
  type TickerMessage,
  type UserProfile,
} from '../shared/types.ts';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'customers', label: 'Customers' },
  { id: 'promotions', label: 'Promotions & Offers' },
  { id: 'ticker', label: 'Ticker Messages' },
  { id: 'products', label: 'Products & Catalogue' },
  { id: 'homepage', label: 'Banners & Collections' },
  { id: 'orders', label: 'Orders' },
  { id: 'shops', label: 'Shops & Branches' },
  { id: 'team', label: 'Team & Permissions' },
  { id: 'settings', label: 'Company & Policies' },
  { id: 'database', label: 'Supabase Readiness' },
];

const TICKER_ICON_OPTIONS: Array<{ value: TickerMessage['iconName']; label: string }> = [
  { value: 'tag', label: 'Tag' },
  { value: 'layers', label: 'Layers / Fabrics' },
  { value: 'compass', label: 'Explore' },
  { value: 'arrow-right', label: 'Arrow' },
  { value: 'percent', label: 'Percent / Offer' },
];

export function CeoPortalPage() {
  const { showToast, refreshStorefront } = useRozzor();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [metrics, setMetrics] = useState({
    activeProducts: 0,
    totalOrders: 0,
    placeholderOrderValueInr: 0,
    lowStockItems: 0,
    physicalShops: 0,
    teamMembers: 0,
    activeBanners: 0,
    approvedPromotions: 0,
  });
  const [categoryBreakdown, setCategoryBreakdown] = useState<
    Array<{ slug: CategorySlug; productCount: number; stockUnits: number }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [readiness, setReadiness] = useState<SupabaseReadinessStatus | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [tickerMessages, setTickerMessages] = useState<TickerMessage[]>([]);
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [collections, setCollections] = useState<HomeCollection[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [team, setTeam] = useState<UserProfile[]>([]);
  const [customers, setCustomers] = useState<CeoCustomerSummary[]>([]);
  const [emailNotifications, setEmailNotifications] = useState<EmailNotificationRecord[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  // Forms
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodCategory, setProdCategory] = useState<CategorySlug>('cotton-fabrics');
  const [prodSubcat, setProdSubcat] = useState('Cotton Bolts');
  const [prodPrice, setProdPrice] = useState('650');
  const [prodStock, setProdStock] = useState('30');
  const [prodUnit, setProdUnit] = useState('Per metre (sample)');
  const [prodDesc, setProdDesc] = useState('');

  const [promoCode, setPromoCode] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoBadge, setPromoBadge] = useState('');
  const [promoDesc, setPromoDesc] = useState('');
  const [promoPercent, setPromoPercent] = useState('15');
  const [promoCategory, setPromoCategory] = useState<CategorySlug | 'all'>('all');

  const [tickerText, setTickerText] = useState('');
  const [tickerIcon, setTickerIcon] = useState<TickerMessage['iconName']>('tag');
  const [tickerLink, setTickerLink] = useState('/catalog');

  const [bannerEyebrow, setBannerEyebrow] = useState('Sample Campaign · Placeholder');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCta, setBannerCta] = useState('Explore Collection');
  const [bannerTarget, setBannerTarget] = useState('/catalog');
  const [bannerImg, setBannerImg] = useState('/src/assets/images/hero_cotton_bolts_1798733237694.jpg');
  const [bannerPromotionId, setBannerPromotionId] = useState<string>('');

  const [shopCode, setShopCode] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopCity, setShopCity] = useState('Location pending confirmation');

  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberRole, setMemberRole] = useState<PortalRole>('staff');
  const [memberPerms, setMemberPerms] = useState<StaffPermission[]>(['online_ops']);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, pr, pm, tk, bn, co, od, sh, tm, st, cs] = await Promise.all([
        rozzorApi.getCeoOverview(),
        rozzorApi.getOpsProducts(),
        rozzorApi.getCeoPromotions(),
        rozzorApi.getCeoTicker(),
        rozzorApi.getCeoBanners(),
        rozzorApi.getCeoCollections(),
        rozzorApi.getOpsOrders(),
        rozzorApi.getShops(),
        rozzorApi.getTeam(),
        rozzorApi.getStorefront(),
        rozzorApi.getCeoCustomers(),
      ]);
      setMetrics(ov.metrics);
      setCategoryBreakdown(ov.categoryBreakdown ?? []);
      setAuditLogs(ov.auditLogs ?? []);
      setReadiness(ov.readiness);
      setProducts(pr.products);
      setPromotions(pm.promotions);
      setTickerMessages(tk.tickerMessages);
      setBanners(bn.banners);
      setCollections(co.collections);
      setOrders(od.orders);
      setShops(sh.shops);
      setTeam(tm.users);
      setSettings(st.settings);
      setCustomers(cs.customers ?? []);
      setEmailNotifications(cs.emailNotifications ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load CEO workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleToggleCustomerField = async (
    customer: CeoCustomerSummary,
    patch: { isActive?: boolean; emailVerified?: boolean }
  ) => {
    try {
      await rozzorApi.updateCeoCustomer(customer.id, patch);
      showToast(`Updated ${customer.fullName}.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update customer.', 'error');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddProduct = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createProduct({
        name: prodName,
        sku: prodSku,
        categorySlug: prodCategory,
        subcategory: prodSubcat,
        description: prodDesc,
        basePriceInr: Number(prodPrice),
        stockQuantity: Number(prodStock),
        unitLabel: prodUnit,
        isFeatured: true,
        isNewArrival: true,
        isPopular: false,
      });
      setProdName('');
      setProdSku('');
      setProdDesc('');
      showToast('Product added to storefront catalogue.', 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add product.', 'error');
    }
  };

  const toggleProductFlag = async (
    product: Product,
    field: 'isFeatured' | 'isNewArrival' | 'isPopular'
  ) => {
    try {
      await rozzorApi.updateProduct(product.id, { [field]: !product[field] });
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleCreatePromotion = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createPromotion({
        code: promoCode.trim().toUpperCase(),
        title: promoTitle.trim(),
        badgeText: promoBadge.trim().toUpperCase(),
        description: promoDesc.trim(),
        discountPercent: Number(promoPercent),
        categorySlug: promoCategory === 'all' ? null : promoCategory,
      });
      setPromoCode('');
      setPromoTitle('');
      setPromoBadge('');
      setPromoDesc('');
      showToast('Draft promotion created. Approve and activate when ready to display.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create promotion.', 'error');
    }
  };

  const handleTogglePromotion = async (
    promo: Promotion,
    patch: Partial<Pick<Promotion, 'isApproved' | 'isActive'>>
  ) => {
    try {
      await rozzorApi.updatePromotion(promo.id, patch);
      showToast('Promotion updated.', 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update promotion.', 'error');
    }
  };

  const handleAddTicker = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createTicker({
        text: tickerText.trim(),
        iconName: tickerIcon,
        linkTarget: tickerLink.trim() || '/catalog',
        isActive: true,
      });
      setTickerText('');
      showToast('Ticker message published.', 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add ticker message.', 'error');
    }
  };

  const handleToggleTicker = async (msg: TickerMessage) => {
    try {
      await rozzorApi.updateTicker(msg.id, { isActive: !msg.isActive });
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update ticker message.', 'error');
    }
  };

  const handleDeleteTicker = async (id: string) => {
    try {
      await rozzorApi.deleteTicker(id);
      showToast('Ticker message removed.', 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete ticker message.', 'error');
    }
  };

  const handleAddBanner = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createBanner({
        eyebrow: bannerEyebrow,
        title: bannerTitle,
        subtitle: bannerSubtitle,
        ctaLabel: bannerCta,
        ctaTarget: bannerTarget,
        imageUrl: bannerImg,
        promotionId: bannerPromotionId || null,
      });
      setBannerTitle('');
      setBannerSubtitle('');
      setBannerPromotionId('');
      showToast('Hero banner created.', 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create banner.', 'error');
    }
  };

  const handleBannerPromotionChange = async (bannerId: string, promotionId: string) => {
    try {
      await rozzorApi.updateBanner(bannerId, { promotionId: promotionId || null });
      showToast('Banner offer link updated.', 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update banner offer.', 'error');
    }
  };

  const toggleBannerActive = async (banner: HeroBanner) => {
    try {
      await rozzorApi.updateBanner(banner.id, { isActive: !banner.isActive });
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update banner.', 'error');
    }
  };

  const toggleCollectionActive = async (col: HomeCollection) => {
    try {
      await rozzorApi.updateCollection(col.id, { isActive: !col.isActive });
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update collection.', 'error');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await rozzorApi.updateOpsOrder(orderId, { status });
      showToast('Order status updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update order.', 'error');
    }
  };

  const handleAddShop = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createShop({
        code: shopCode,
        name: shopName,
        cityLabel: shopCity,
        managerName: 'Unassigned (Sample)',
        stockUnitsTarget: 250,
      });
      setShopCode('');
      setShopName('');
      showToast('Placeholder shop record added.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add shop.', 'error');
    }
  };

  const handleCreateMember = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createTeamMember({
        fullName: memberName,
        email: memberEmail,
        password: memberPassword,
        role: memberRole,
        staffPermissions: memberRole === 'staff' ? memberPerms : ['online_ops', 'billing', 'restocking'],
      });
      setMemberName('');
      setMemberEmail('');
      setMemberPassword('');
      showToast('Team account created.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create team member.', 'error');
    }
  };

  const toggleMemberPerm = async (member: UserProfile, perm: StaffPermission) => {
    const exists = member.staffPermissions.includes(perm);
    const nextPerms = exists
      ? member.staffPermissions.filter((p) => p !== perm)
      : [...member.staffPermissions, perm];
    try {
      await rozzorApi.updateTeamMember(member.id, { staffPermissions: nextPerms });
      showToast('Staff permissions updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update permissions.', 'error');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      await rozzorApi.updateSettings(settings);
      showToast('Storefront footer & policy placeholders saved.', 'success');
      await refreshStorefront();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    }
  };

  return (
    <PortalShell
      portalTitle="CEO / Super Admin"
      subtitle="Full administrative governance across ROZZOR"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 rozzor-skeleton rounded-xl" />
            ))}
          </div>
          <div className="h-64 rozzor-skeleton rounded-xl" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-silver/40 bg-charcoal p-6 text-sm text-platinum">
          {error}
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'Active Products', value: metrics.activeProducts },
                  { label: 'Approved Live Offers', value: metrics.approvedPromotions },
                  { label: 'Orders Recorded', value: metrics.totalOrders },
                  { label: 'Low Stock Alerts', value: metrics.lowStockItems },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-charcoal-light bg-charcoal-dark p-5"
                  >
                    <p className="text-xs text-silver-muted">{stat.label}</p>
                    <p className="mt-2 font-mono-tabular text-2xl font-semibold text-platinum">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                  <h2 className="font-display text-xl font-semibold text-platinum">
                    Recent Orders (Placeholder)
                  </h2>
                  <p className="mt-1 text-xs text-silver-muted">
                    Total recorded value: {formatInr(metrics.placeholderOrderValueInr)}
                  </p>
                  <div className="mt-4 divide-y divide-charcoal text-sm">
                    {orders.slice(0, 5).map((order) => (
                      <div key={order.id} className="flex items-center justify-between gap-4 py-3">
                        <div>
                          <p className="font-mono-tabular font-medium text-platinum">
                            {order.orderNumber}
                          </p>
                          <p className="text-xs text-silver-muted">
                            {order.customerName} · {ORDER_STATUS_LABELS[order.status]}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-mono-tabular font-medium text-platinum">
                            {formatInr(order.totalInr ?? order.subtotalInr)}
                          </span>
                          {order.discountInr > 0 && (
                            <p className="text-[11px] text-silver-bright font-mono-tabular">
                              -{formatInr(order.discountInr)} offer
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                  <h2 className="font-display text-xl font-semibold text-platinum">
                    Confirmed Category Stock
                  </h2>
                  <div className="mt-4 space-y-3.5 text-sm">
                    {categoryBreakdown.map((item) => {
                      const maxStock = Math.max(
                        1,
                        ...categoryBreakdown.map((c) => c.stockUnits)
                      );
                      const pct = Math.min(100, Math.round((item.stockUnits / maxStock) * 100));
                      return (
                        <div key={item.slug}>
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-platinum">
                              {CATEGORY_LABELS[item.slug]}
                            </span>
                            <span className="font-mono-tabular text-silver-muted">
                              {item.productCount} SKUs · {item.stockUnits} units
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-jet">
                            <div
                              className="h-full rounded-full bg-silver transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                  <h2 className="font-display text-xl font-semibold text-platinum">
                    Operational Footprint
                  </h2>
                  <dl className="mt-4 divide-y divide-charcoal text-sm">
                    <div className="flex justify-between py-3">
                      <dt className="text-silver-muted">Confirmed Product Categories</dt>
                      <dd className="font-mono-tabular font-medium text-platinum">4</dd>
                    </div>
                    <div className="flex justify-between py-3">
                      <dt className="text-silver-muted">Active Homepage Banners</dt>
                      <dd className="font-mono-tabular font-medium text-platinum">
                        {metrics.activeBanners}
                      </dd>
                    </div>
                    <div className="flex justify-between py-3">
                      <dt className="text-silver-muted">Physical Shop Slots</dt>
                      <dd className="font-mono-tabular font-medium text-platinum">
                        {metrics.physicalShops}
                      </dd>
                    </div>
                    <div className="flex justify-between py-3">
                      <dt className="text-silver-muted">Registered Accounts</dt>
                      <dd className="font-mono-tabular font-medium text-platinum">
                        {metrics.teamMembers}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                  <h2 className="font-display text-xl font-semibold text-platinum">
                    Recent Admin Audit Log
                  </h2>
                  <div className="mt-4 max-h-64 divide-y divide-charcoal overflow-y-auto text-sm">
                    {auditLogs.length === 0 ? (
                      <p className="py-4 text-xs text-silver-muted">No audit entries recorded yet.</p>
                    ) : (
                      auditLogs.slice(0, 12).map((entry) => (
                        <div key={entry.id} className="py-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-platinum">{entry.actorName}</span>
                            <span className="font-mono-tabular text-[11px] text-silver-dim">
                              {new Date(entry.createdAt).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-silver-muted">{entry.summary}</p>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'customers' && (() => {
            const q = customerSearch.trim().toLowerCase();
            const filteredCustomers = customers.filter(
              (c) =>
                !q ||
                c.fullName.toLowerCase().includes(q) ||
                c.email.toLowerCase().includes(q) ||
                c.phone.toLowerCase().includes(q)
            );
            const verifiedCount = customers.filter((c) => c.emailVerified).length;
            const totalLinkedOrders = customers.reduce((sum, c) => sum + c.orderCount, 0);
            const totalCustomerSpend = customers.reduce((sum, c) => sum + c.totalSpentInr, 0);

            return (
              <div className="space-y-8">
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    { label: 'Total Customers', value: customers.length },
                    { label: 'Verified Emails', value: verifiedCount },
                    { label: 'Linked Orders', value: totalLinkedOrders },
                    { label: 'Customer Order Value', value: formatInr(totalCustomerSpend) },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-charcoal-light bg-charcoal-dark p-5"
                    >
                      <p className="text-xs text-silver-muted">{stat.label}</p>
                      <p className="mt-2 font-mono-tabular text-2xl font-semibold text-platinum">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-platinum">
                        Customer Directory &amp; Linked Orders
                      </h2>
                      <p className="mt-0.5 text-xs text-silver-muted">
                        Registered customer accounts and checkout buyers linked automatically by email &amp; user ID.
                      </p>
                    </div>
                    <input
                      type="search"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Filter name, email, or phone..."
                      className="h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none sm:w-64"
                    />
                  </div>

                  {filteredCustomers.length === 0 ? (
                    <p className="py-8 text-center text-sm text-silver-muted">
                      No customers matched your search.
                    </p>
                  ) : (
                    <div className="mt-5 divide-y divide-charcoal">
                      {filteredCustomers.map((cust) => {
                        const isOpen = expandedCustomerId === cust.id;
                        const isGuest = cust.id.startsWith('guest-');
                        return (
                          <div key={cust.id} className="py-4">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-semibold text-platinum">{cust.fullName}</p>
                                  <span className="font-mono-tabular text-[11px] uppercase text-silver-dim">
                                    {cust.authProvider}
                                    {isGuest ? ' · guest' : ''}
                                  </span>
                                  <span
                                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                      cust.emailVerified
                                        ? 'bg-silver text-jet'
                                        : 'border border-charcoal bg-jet text-silver-muted'
                                    }`}
                                  >
                                    {cust.emailVerified ? 'Verified' : 'Unverified'}
                                  </span>
                                </div>
                                <p className="mt-0.5 font-mono-tabular text-xs text-silver-muted">
                                  {cust.email}
                                  {cust.phone ? ` · ${cust.phone}` : ''}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <div className="mr-2 text-right">
                                  <p className="font-mono-tabular text-sm font-semibold text-platinum">
                                    {formatInr(cust.totalSpentInr)}
                                  </p>
                                  <p className="text-[11px] text-silver-dim">
                                    {cust.orderCount} order{cust.orderCount === 1 ? '' : 's'}
                                  </p>
                                </div>

                                {!isGuest && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleToggleCustomerField(cust, {
                                          emailVerified: !cust.emailVerified,
                                        })
                                      }
                                      className="rounded-lg border border-charcoal-light bg-jet px-3 py-1.5 text-xs font-medium text-silver-light hover:bg-charcoal cursor-pointer"
                                    >
                                      {cust.emailVerified ? 'Mark Unverified' : 'Verify Email'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleToggleCustomerField(cust, {
                                          isActive: !cust.isActive,
                                        })
                                      }
                                      className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                                        cust.isActive
                                          ? 'bg-silver text-jet'
                                          : 'border border-charcoal-light bg-jet text-silver-muted'
                                      }`}
                                    >
                                      {cust.isActive ? 'Active' : 'Disabled'}
                                    </button>
                                  </>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setExpandedCustomerId(isOpen ? null : cust.id)}
                                  className="rounded-lg border border-charcoal-light bg-jet px-3 py-1.5 text-xs font-semibold text-platinum hover:bg-charcoal cursor-pointer"
                                >
                                  {isOpen ? 'Hide Orders' : `View Orders (${cust.orderCount})`}
                                </button>
                              </div>
                            </div>

                            {isOpen && (
                              <div className="mt-3 rounded-xl border border-charcoal bg-jet p-4 text-xs">
                                <p className="font-semibold text-silver-light">
                                  Delivery Address: {cust.address || 'Not saved yet'}
                                </p>
                                {cust.orders.length === 0 ? (
                                  <p className="mt-2 text-silver-dim">
                                    No orders placed under this account yet.
                                  </p>
                                ) : (
                                  <ul className="mt-3 divide-y divide-charcoal">
                                    {cust.orders.map((ord) => (
                                      <li
                                        key={ord.id}
                                        className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                                      >
                                        <div>
                                          <p className="font-mono-tabular font-semibold text-platinum">
                                            {ord.orderNumber} · {ORDER_STATUS_LABELS[ord.status]}
                                          </p>
                                          <p className="text-silver-muted">
                                            {ord.items
                                              .map((i) => `${i.productName} (${i.quantity})`)
                                              .join(', ')}
                                          </p>
                                        </div>
                                        <span className="font-mono-tabular font-semibold text-platinum">
                                          {formatInr(ord.totalInr ?? ord.subtotalInr)}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Email Dispatch Ledger */}
                <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                  <h2 className="font-display text-xl font-semibold text-platinum">
                    Order &amp; Verification Email Ledger
                  </h2>
                  <p className="mt-0.5 text-xs text-silver-muted">
                    Every automatic order confirmation email and OTP email dispatched by ROZZOR.
                  </p>
                  <div className="mt-4 max-h-72 divide-y divide-charcoal overflow-y-auto text-xs">
                    {emailNotifications.length === 0 ? (
                      <p className="py-4 text-silver-muted">No customer emails dispatched yet.</p>
                    ) : (
                      emailNotifications.map((msg) => (
                        <div key={msg.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <div>
                            <p className="font-semibold text-platinum">{msg.subject}</p>
                            <p className="text-silver-muted">
                              To: <span className="font-mono-tabular">{msg.recipientEmail}</span> · {msg.summary}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-[11px] uppercase text-silver-dim">
                            {msg.status === 'dispatched' ? 'Sent' : 'Logged'} ·{' '}
                            {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'promotions' && (
            <div className="space-y-8">
              <div className="rounded-xl border border-silver/35 bg-charcoal p-5 text-sm text-platinum">
                <p className="font-semibold">Approval gate for advertised discounts</p>
                <p className="mt-1 text-xs leading-relaxed text-silver-muted">
                  Percentage discounts (including UP TO 50% OFF) are never shown on the ticker bar,
                  hero banner, product cards, or cart checkout until a CEO explicitly marks the offer
                  both <strong>Approved</strong> and <strong>Active</strong>.
                </p>
              </div>

              <form
                onSubmit={handleCreatePromotion}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Create Draft Promotion
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Code (e.g. COTTON-15)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none uppercase"
                  />
                  <input
                    type="text"
                    required
                    value={promoTitle}
                    onChange={(e) => setPromoTitle(e.target.value)}
                    placeholder="Internal title"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={promoBadge}
                    onChange={(e) => setPromoBadge(e.target.value)}
                    placeholder="Badge label (e.g. UP TO 15% OFF)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    max={90}
                    value={promoPercent}
                    onChange={(e) => setPromoPercent(e.target.value)}
                    placeholder="Discount %"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <select
                    value={promoCategory}
                    onChange={(e) => setPromoCategory(e.target.value as CategorySlug | 'all')}
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  >
                    <option value="all">All 4 Confirmed Categories</option>
                    {(Object.keys(CATEGORY_LABELS) as CategorySlug[]).map((slug) => (
                      <option key={slug} value={slug}>
                        {CATEGORY_LABELS[slug]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={promoDesc}
                    onChange={(e) => setPromoDesc(e.target.value)}
                    placeholder="Short campaign note"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
                >
                  Save as Draft Offer
                </button>
              </form>

              <div className="space-y-4">
                {promotions.map((promo) => {
                  const live = isPromotionLive(promo);
                  return (
                    <div
                      key={promo.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
                    >
                      <div className="max-w-xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular text-xs font-semibold text-silver-bright">
                            {promo.code}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                              live
                                ? 'bg-silver text-jet'
                                : 'border border-charcoal bg-jet text-silver-muted'
                            }`}
                          >
                            {live
                              ? 'Live on Storefront'
                              : promo.isApproved
                                ? 'Approved · Paused'
                                : 'Draft · Pending Approval'}
                          </span>
                          <span className="font-mono-tabular text-xs font-semibold text-platinum">
                            {promo.discountPercent}% OFF
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-semibold text-platinum">
                          {promo.title} — <span className="text-silver-bright">{promo.badgeText}</span>
                        </h3>
                        <p className="mt-1 text-xs text-silver-muted">
                          Scope:{' '}
                          {promo.categorySlug
                            ? CATEGORY_LABELS[promo.categorySlug]
                            : 'All confirmed categories'}
                          {promo.description ? ` · ${promo.description}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleTogglePromotion(promo, {
                              isApproved: !promo.isApproved,
                              ...(promo.isApproved ? { isActive: false } : {}),
                            })
                          }
                          className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                            promo.isApproved
                              ? 'border border-charcoal-light bg-jet text-silver-light hover:bg-charcoal'
                              : 'bg-silver text-jet hover:bg-platinum'
                          }`}
                        >
                          {promo.isApproved ? 'Revoke Approval' : 'Approve Offer'}
                        </button>
                        <button
                          type="button"
                          disabled={!promo.isApproved && !promo.isActive}
                          onClick={() =>
                            void handleTogglePromotion(promo, { isActive: !promo.isActive })
                          }
                          className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                            promo.isActive
                              ? 'bg-silver text-jet hover:bg-platinum'
                              : 'border border-charcoal-light bg-charcoal-dark text-platinum hover:bg-charcoal-mid'
                          }`}
                        >
                          {promo.isActive ? 'Pause' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'ticker' && (
            <div className="space-y-8">
              <form
                onSubmit={handleAddTicker}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Add Announcement Ticker Message
                </h2>
                <p className="mt-1 text-xs text-silver-muted">
                  Approved active promotions automatically appear in the scrolling bar. Use this form
                  for evergreen brand announcements.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-4">
                  <input
                    type="text"
                    required
                    value={tickerText}
                    onChange={(e) => setTickerText(e.target.value)}
                    placeholder="Message text (e.g. EXPLORE OUR LATEST COLLECTION)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none sm:col-span-2"
                  />
                  <select
                    value={tickerIcon}
                    onChange={(e) => setTickerIcon(e.target.value as TickerMessage['iconName'])}
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  >
                    {TICKER_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Icon: {opt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={tickerLink}
                    onChange={(e) => setTickerLink(e.target.value)}
                    placeholder="Link route (/catalog)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-semibold text-jet hover:bg-platinum cursor-pointer"
                >
                  Add Ticker Message
                </button>
              </form>

              <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Configured Ticker Rotation
                </h2>
                <div className="mt-4 divide-y divide-charcoal">
                  {tickerMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-platinum">{msg.text}</p>
                        <p className="text-xs text-silver-muted">
                          Icon: {msg.iconName} · Link: {msg.linkTarget}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleTicker(msg)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            msg.isActive
                              ? 'bg-silver text-jet'
                              : 'border border-charcoal-light bg-jet text-silver-muted'
                          }`}
                        >
                          {msg.isActive ? 'Visible' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTicker(msg.id)}
                          className="rounded-lg border border-charcoal-light px-3 py-1.5 text-xs font-medium text-silver-bright hover:bg-charcoal cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'products' && (
            <div className="space-y-8">
              <form
                onSubmit={handleAddProduct}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Add Product (Confirmed Categories Only)
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="Product name"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={prodSku}
                    onChange={(e) => setProdSku(e.target.value)}
                    placeholder="SKU (e.g. RZR-CTF-209)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value as CategorySlug)}
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  >
                    {(Object.keys(CATEGORY_LABELS) as CategorySlug[]).map((slug) => (
                      <option key={slug} value={slug}>
                        {CATEGORY_LABELS[slug]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={prodSubcat}
                    onChange={(e) => setProdSubcat(e.target.value)}
                    placeholder="Subcategory"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="Price (INR)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    placeholder="Stock quantity"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    placeholder="Unit label"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Short product description"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none sm:col-span-2"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-semibold text-jet hover:bg-platinum cursor-pointer"
                >
                  Add to Catalogue
                </button>
              </form>

              <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3">Homepage Placement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-charcoal">
                    {products.map((product) => (
                      <tr key={product.id} className="hover:bg-charcoal/40">
                        <td className="px-4 py-3">
                          <p className="font-medium text-platinum">{product.name}</p>
                          <p className="font-mono-tabular text-xs text-silver-muted">{product.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-silver-muted">
                          {CATEGORY_LABELS[product.categorySlug]}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular text-platinum">
                          {formatInr(product.basePriceInr)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular text-platinum">
                          {product.stockQuantity}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                ['isFeatured', 'Featured'],
                                ['isNewArrival', 'New'],
                                ['isPopular', 'Popular'],
                              ] as const
                            ).map(([field, label]) => (
                              <button
                                key={field}
                                type="button"
                                onClick={() => void toggleProductFlag(product, field)}
                                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                                  product[field]
                                    ? 'bg-silver text-jet'
                                    : 'border border-charcoal-light bg-jet text-silver-muted'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'homepage' && (
            <div className="space-y-8">
              <form
                onSubmit={handleAddBanner}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Add Homepage Hero Banner
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <input
                    type="text"
                    value={bannerEyebrow}
                    onChange={(e) => setBannerEyebrow(e.target.value)}
                    placeholder="Eyebrow kicker"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    placeholder="Headline"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={bannerSubtitle}
                    onChange={(e) => setBannerSubtitle(e.target.value)}
                    placeholder="Subtitle copy"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={bannerCta}
                    onChange={(e) => setBannerCta(e.target.value)}
                    placeholder="CTA button label"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    value={bannerTarget}
                    onChange={(e) => setBannerTarget(e.target.value)}
                    placeholder="CTA route (e.g. /catalog)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    value={bannerImg}
                    onChange={(e) => setBannerImg(e.target.value)}
                    placeholder="Image path or URL"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <select
                    value={bannerPromotionId}
                    onChange={(e) => setBannerPromotionId(e.target.value)}
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  >
                    <option value="">No linked promotion badge</option>
                    {promotions.map((promo) => (
                      <option key={promo.id} value={promo.id}>
                        {promo.badgeText} ({isPromotionLive(promo) ? 'Live' : 'Draft / Hidden'})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-semibold text-jet hover:bg-platinum cursor-pointer"
                >
                  Publish Banner to Rotation
                </button>
              </form>

              <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Hero Banner Rotation
                </h2>
                <p className="mt-1 text-xs text-silver-muted">
                  A linked offer badge only renders on the storefront when the associated promotion is
                  approved and active.
                </p>
                <div className="mt-4 divide-y divide-charcoal">
                  {banners.map((banner) => (
                    <div
                      key={banner.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div className="max-w-xl">
                        <p className="text-sm font-semibold text-platinum">{banner.title}</p>
                        <p className="text-xs text-silver-muted">{banner.subtitle}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Linked promotion for ${banner.title}`}
                          value={banner.promotionId ?? ''}
                          onChange={(e) =>
                            void handleBannerPromotionChange(banner.id, e.target.value)
                          }
                          className="h-9 rounded-lg border border-charcoal-light bg-jet px-2.5 text-xs text-platinum focus:border-silver focus:outline-none"
                        >
                          <option value="">No offer badge</option>
                          {promotions.map((promo) => (
                            <option key={promo.id} value={promo.id}>
                              {promo.badgeText} ({isPromotionLive(promo) ? 'Live' : 'Hidden'})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void toggleBannerActive(banner)}
                          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                            banner.isActive
                              ? 'bg-silver text-jet'
                              : 'border border-charcoal-light bg-jet text-silver-muted'
                          }`}
                        >
                          {banner.isActive ? 'Visible' : 'Hidden'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Horizontal Homepage Carousels
                </h2>
                <div className="mt-4 divide-y divide-charcoal">
                  {collections.map((col) => (
                    <div
                      key={col.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-platinum">{col.title}</p>
                        <p className="text-xs text-silver-muted">{col.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleCollectionActive(col)}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                          col.isActive
                            ? 'bg-silver text-jet'
                            : 'border border-charcoal-light bg-jet text-silver-muted'
                        }`}
                      >
                        {col.isActive ? 'Visible' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal">
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-4 py-3 font-mono-tabular text-xs font-medium text-platinum">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-platinum">{order.customerName}</p>
                        <p className="text-xs text-silver-muted">{order.customerEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-platinum">
                        <div>{formatInr(order.totalInr ?? order.subtotalInr)}</div>
                        {order.discountInr > 0 && (
                          <div className="text-[11px] text-silver-bright">
                            Saved {formatInr(order.discountInr)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-silver-muted">
                        {order.paymentStatus === 'not_charged_demo'
                          ? 'Not charged (demo)'
                          : 'Pending gateway'}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            void handleOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          aria-label={`Order status for ${order.orderNumber}`}
                          className="h-9 rounded-lg border border-charcoal-light bg-jet px-2.5 text-xs font-medium text-platinum focus:border-silver focus:outline-none"
                        >
                          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'shops' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddShop}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Register Physical Shop Slot (Placeholder)
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={shopCode}
                    onChange={(e) => setShopCode(e.target.value)}
                    placeholder="Branch code (e.g. RZR-BR-03)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Shop label"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    value={shopCity}
                    onChange={(e) => setShopCity(e.target.value)}
                    placeholder="Location note"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
                >
                  Add Branch Slot
                </button>
              </form>

              <div className="grid gap-5 md:grid-cols-2">
                {shops.map((shop) => (
                  <div key={shop.id} className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                    <p className="font-mono-tabular text-xs text-silver-bright">{shop.code}</p>
                    <h3 className="mt-1 text-lg font-semibold text-platinum">{shop.name}</h3>
                    <p className="mt-1 text-xs text-silver-muted">{shop.cityLabel}</p>
                    <p className="mt-3 text-sm text-silver-muted">{shop.operationalNotes}</p>
                    <div className="mt-4 flex justify-between border-t border-charcoal-light pt-3 text-xs text-silver-muted">
                      <span>Manager: {shop.managerName}</span>
                      <span className="font-mono-tabular">
                        Stock {shop.currentStockUnits} / {shop.stockUnitsTarget}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'team' && (
            <div className="space-y-8">
              <form
                onSubmit={handleCreateMember}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Create Manager or Staff Account
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Full name"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="Work email"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={memberPassword}
                    onChange={(e) => setMemberPassword(e.target.value)}
                    placeholder="Initial password (8+ chars)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as PortalRole)}
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="ceo">CEO / Super Admin</option>
                  </select>
                </div>

                {memberRole === 'staff' && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {(Object.keys(STAFF_PERMISSION_LABELS) as StaffPermission[]).map((perm) => (
                      <label
                        key={perm}
                        className="inline-flex items-center gap-2 rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-xs font-medium text-platinum cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={memberPerms.includes(perm)}
                          onChange={() =>
                            setMemberPerms((prev) =>
                              prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
                            )
                          }
                          className="accent-silver"
                        />
                        {STAFF_PERMISSION_LABELS[perm]}
                      </label>
                    ))}
                  </div>
                )}

                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
                >
                  Create Account
                </button>
              </form>

              <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                    <tr>
                      <th className="px-4 py-3">Account</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Permissions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-charcoal">
                    {team.map((member) => (
                      <tr key={member.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-platinum">{member.fullName}</p>
                          <p className="text-xs text-silver-muted">{member.email}</p>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-silver-light">
                          {ROLE_LABELS[member.role]}
                        </td>
                        <td className="px-4 py-3">
                          {member.role === 'staff' ? (
                            <div className="flex flex-wrap gap-1.5">
                              {(Object.keys(STAFF_PERMISSION_LABELS) as StaffPermission[]).map(
                                (perm) => (
                                  <button
                                    key={perm}
                                    type="button"
                                    onClick={() => void toggleMemberPerm(member, perm)}
                                    className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                                      member.staffPermissions.includes(perm)
                                        ? 'bg-silver text-jet'
                                        : 'border border-charcoal-light bg-jet text-silver-muted'
                                    }`}
                                  >
                                    {STAFF_PERMISSION_LABELS[perm]}
                                  </button>
                                )
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-silver-muted">Role-level access</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'settings' && settings && (
            <form
              onSubmit={handleSaveSettings}
              className="space-y-4 rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
            >
              <h2 className="font-display text-xl font-semibold text-platinum">
                Configurable Footer & Unconfirmed Policy Notices
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ['tagline', 'Business tagline'],
                    ['addressPlaceholder', 'Address placeholder'],
                    ['phonePlaceholder', 'Phone placeholder'],
                    ['emailPlaceholder', 'Email placeholder'],
                    ['hoursPlaceholder', 'Operating hours placeholder'],
                    ['tradeModeNotice', 'Retail / wholesale notice'],
                    ['shippingPolicyNotice', 'Shipping policy notice'],
                    ['returnPolicyNotice', 'Return policy notice'],
                    ['paymentPolicyNotice', 'Payment provider notice'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className={key.includes('Notice') ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs font-medium text-silver-light">{label}</label>
                    <input
                      type="text"
                      value={settings[key]}
                      onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                      className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="rounded-lg bg-silver px-5 py-2.5 text-sm font-semibold text-jet hover:bg-platinum cursor-pointer"
              >
                Save Company Settings
              </button>
            </form>
          )}

          {activeTab === 'database' && readiness && (
            <div className="space-y-6 rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Independent ROZZOR Supabase Readiness
                </h2>
                <p className="mt-1 text-sm text-silver-muted">{readiness.projectIsolationNote}</p>
              </div>

              <dl className="divide-y divide-charcoal text-sm">
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">Current Runtime Store</dt>
                  <dd className="font-medium text-platinum">
                    {readiness.mode === 'supabase'
                      ? 'Connected to live ROZZOR Supabase'
                      : readiness.mode === 'dev_preview_memory'
                        ? 'Dev preview repository (in-memory)'
                        : 'Unconfigured (blocked in strict mode)'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">Production Strict Mode (no silent fallback)</dt>
                  <dd className="font-medium text-platinum">
                    {readiness.productionStrictMode ? 'Enabled' : 'Dev preview allowed'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">Server URL (ROZZOR_SUPABASE_URL)</dt>
                  <dd className="font-medium text-platinum">
                    {readiness.serverUrlConfigured ? 'Configured' : 'Pending'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">
                    Server Service-Role Key (ROZZOR_SUPABASE_SERVICE_ROLE_KEY)
                  </dt>
                  <dd className="font-medium text-platinum">
                    {readiness.serverServiceKeyConfigured ? 'Configured (server-only)' : 'Pending'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">Frontend URL (VITE_ROZZOR_SUPABASE_URL)</dt>
                  <dd className="font-medium text-platinum">
                    {readiness.frontendUrlConfigured ? 'Configured' : 'Pending'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">Frontend Anon Key (VITE_ROZZOR_SUPABASE_ANON_KEY)</dt>
                  <dd className="font-medium text-platinum">
                    {readiness.frontendAnonConfigured ? 'Configured' : 'Pending'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">Service-Role Browser Exposure</dt>
                  <dd className="font-medium text-platinum">Never exposed to frontend</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-silver-muted">Migrations & Atomic Order RPC</dt>
                  <dd className="text-right font-mono-tabular text-xs text-platinum">
                    <div>/supabase/migrations/0001_rozzor_full_schema.sql</div>
                    <div>/supabase/migrations/0002_rozzor_atomic_orders.sql</div>
                    <div className="text-silver-muted">Optional demo: /supabase/seed_demo.sql</div>
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </>
      )}
    </PortalShell>
  );
}
