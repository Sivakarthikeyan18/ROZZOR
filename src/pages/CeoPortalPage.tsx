import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PortalShell } from '../components/PortalShell.tsx';
import {
  CeoAnnouncementsPanel,
  CeoBusinessReportsPanel,
  CeoCouponsPanel,
  CeoPaymentsAndShippingPanel,
} from '../components/CeoOperationsPanels.tsx';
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
  type ProductStatus,
  type ProductVariant,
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
  { id: 'reports', label: 'Business Reports' },
  { id: 'customers', label: 'Customers' },
  { id: 'promotions', label: 'Promotions & Offers' },
  { id: 'coupons', label: 'Coupons' },
  { id: 'announcements', label: 'Announcements' },
  { id: 'ticker', label: 'Ticker Messages' },
  { id: 'products', label: 'Products & Catalogue' },
  { id: 'homepage', label: 'Banners & Collections' },
  { id: 'orders', label: 'Orders' },
  { id: 'payments_shipping', label: 'GPay & Shipping' },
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
    totalProducts: 0,
    activeProducts: 0,
    totalOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    totalRegisteredCustomers: 0,
    totalSalesRevenueInr: 0,
    placeholderOrderValueInr: 0,
    lowStockItems: 0,
    physicalShops: 0,
    teamMembers: 0,
    activeBanners: 0,
    approvedPromotions: 0,
  });
  const [salesSeries, setSalesSeries] = useState<
    Array<{ date: string; revenueInr: number; orderCount: number }>
  >([]);
  const [orderStatusBreakdown, setOrderStatusBreakdown] = useState<
    Array<{ status: OrderStatus; count: number; valueInr: number }>
  >([]);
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

  // Product filters & CRUD modal state
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<CategorySlug | 'all'>('all');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodCategory, setProdCategory] = useState<CategorySlug>('cotton-fabrics');
  const [prodSubcat, setProdSubcat] = useState('Cotton Bolts');
  const [prodPrice, setProdPrice] = useState('650');
  const [prodDiscountPrice, setProdDiscountPrice] = useState('');
  const [prodStock, setProdStock] = useState('30');
  const [prodLowStockThreshold, setProdLowStockThreshold] = useState('8');
  const [prodStatus, setProdStatus] = useState<ProductStatus>('active');
  const [prodUnit, setProdUnit] = useState('Per piece');
  const [prodDesc, setProdDesc] = useState('');
  const [prodFeatured, setProdFeatured] = useState(true);
  const [prodNewArrival, setProdNewArrival] = useState(true);
  const [prodPopular, setProdPopular] = useState(false);
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [prodNewImageUrl, setProdNewImageUrl] = useState('');
  const [prodUploadingImage, setProdUploadingImage] = useState(false);
  const [prodVariants, setProdVariants] = useState<
    Array<Omit<ProductVariant, 'id'> & { id?: string }>
  >([]);
  const [prodSaving, setProdSaving] = useState(false);
  const [deleteTargetProduct, setDeleteTargetProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  // Orders search, filter & detail/tracking modal state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [activeOrderModal, setActiveOrderModal] = useState<Order | null>(null);
  const [editOrderStatus, setEditOrderStatus] = useState<OrderStatus>('pending_confirmation');
  const [editTrackingCarrier, setEditTrackingCarrier] = useState('');
  const [editTrackingNumber, setEditTrackingNumber] = useState('');
  const [editTrackingUrl, setEditTrackingUrl] = useState('');
  const [editFulfillmentNote, setEditFulfillmentNote] = useState('');
  const [savingOrderModal, setSavingOrderModal] = useState(false);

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
      setSalesSeries(ov.salesSeries ?? []);
      setOrderStatusBreakdown(ov.orderStatusBreakdown ?? []);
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

  const openCreateProductModal = () => {
    setEditingProductId(null);
    setProdName('');
    setProdSku('');
    setProdCategory('cotton-fabrics');
    setProdSubcat('Cotton Bolts');
    setProdPrice('650');
    setProdDiscountPrice('');
    setProdStock('30');
    setProdLowStockThreshold('8');
    setProdStatus('active');
    setProdUnit('Per piece');
    setProdDesc('');
    setProdFeatured(true);
    setProdNewArrival(true);
    setProdPopular(false);
    setProdImages([]);
    setProdNewImageUrl('');
    setProdVariants([]);
    setProductModalOpen(true);
  };

  const openEditProductModal = (product: Product) => {
    setEditingProductId(product.id);
    setProdName(product.name);
    setProdSku(product.sku);
    setProdCategory(product.categorySlug);
    setProdSubcat(product.subcategory);
    setProdPrice(String(product.basePriceInr));
    setProdDiscountPrice(
      typeof product.discountPriceInr === 'number' ? String(product.discountPriceInr) : ''
    );
    setProdStock(String(product.stockQuantity));
    setProdLowStockThreshold(String(product.lowStockThreshold));
    setProdStatus(product.status);
    setProdUnit(product.unitLabel);
    setProdDesc(product.description);
    setProdFeatured(product.isFeatured);
    setProdNewArrival(product.isNewArrival);
    setProdPopular(product.isPopular);
    setProdImages([...product.images]);
    setProdNewImageUrl('');
    setProdVariants(product.variants.map((v) => ({ ...v })));
    setProductModalOpen(true);
  };

  const handleUploadProductImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Please select a PNG, JPEG, or WebP image file.', 'error');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      showToast('Image must be 2.5 MB or smaller.', 'error');
      return;
    }
    setProdUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const res = await rozzorApi.uploadProductImage({
        filename: file.name,
        dataBase64: base64,
      });
      setProdImages((prev) => [...prev, res.url]);
      showToast('Image uploaded successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setProdUploadingImage(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = prodNewImageUrl.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('/') && !trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
      showToast('Image URL must start with /, https://, or http://', 'error');
      return;
    }
    setProdImages((prev) => [...prev, trimmed]);
    setProdNewImageUrl('');
  };

  const handleAddVariantRow = () => {
    setProdVariants((prev) => [
      ...prev,
      {
        label: 'M · Jet Black',
        size: 'M',
        colorName: 'Jet Black',
        colorHex: '#111111',
        fabricDetail: '',
        priceInr: Number(prodPrice) || 0,
        stockQuantity: 10,
        skuSuffix: `V${prev.length + 1}`,
      },
    ]);
  };

  const handleSaveProductModal = async (e: FormEvent) => {
    e.preventDefault();
    const basePrice = Number(prodPrice);
    const discRaw = prodDiscountPrice.trim();
    const discountPriceInr =
      discRaw === '' ? null : Number.isFinite(Number(discRaw)) ? Number(discRaw) : null;
    if (discountPriceInr !== null && discountPriceInr >= basePrice) {
      showToast('Discounted price must be lower than the base price.', 'error');
      return;
    }
    const payload = {
      name: prodName.trim(),
      sku: prodSku.trim().toUpperCase(),
      categorySlug: prodCategory,
      subcategory: prodSubcat.trim() || 'Core',
      description: prodDesc.trim(),
      basePriceInr: basePrice,
      discountPriceInr,
      stockQuantity: Number(prodStock),
      lowStockThreshold: Number(prodLowStockThreshold),
      unitLabel: prodUnit.trim() || 'Per piece',
      status: prodStatus,
      images: prodImages,
      variants: prodVariants.map((v) => ({
        ...v,
        label: v.label.trim() || `${v.size.trim()} · ${v.colorName.trim()}`,
        size: v.size.trim() || 'Free Size',
        colorName: v.colorName.trim() || 'Black',
        colorHex: /^#[0-9a-fA-F]{3,8}$/.test(v.colorHex.trim()) ? v.colorHex.trim() : '#111111',
        priceInr: Number(v.priceInr) || 0,
        stockQuantity: Math.max(0, Math.round(Number(v.stockQuantity) || 0)),
      })),
      isFeatured: prodFeatured,
      isNewArrival: prodNewArrival,
      isPopular: prodPopular,
    };

    setProdSaving(true);
    try {
      if (editingProductId) {
        await rozzorApi.updateProduct(editingProductId, payload);
        showToast('Product updated in storefront catalogue.', 'success');
      } else {
        await rozzorApi.createProduct(payload);
        showToast('Product added to storefront catalogue.', 'success');
      }
      setProductModalOpen(false);
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save product.', 'error');
    } finally {
      setProdSaving(false);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deleteTargetProduct) return;
    setDeletingProduct(true);
    try {
      await rozzorApi.deleteProduct(deleteTargetProduct.id);
      showToast(`Deleted ${deleteTargetProduct.name}.`, 'success');
      setDeleteTargetProduct(null);
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete product.', 'error');
    } finally {
      setDeletingProduct(false);
    }
  };

  const handleAdjustStock = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stockQuantity + delta);
    try {
      await rozzorApi.updateProduct(product.id, { stockQuantity: nextStock });
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update stock.', 'error');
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

  const openOrderModal = (order: Order) => {
    setActiveOrderModal(order);
    setEditOrderStatus(order.status);
    setEditTrackingCarrier(order.trackingCarrier ?? '');
    setEditTrackingNumber(order.trackingNumber ?? '');
    setEditTrackingUrl(order.trackingUrl ?? '');
    setEditFulfillmentNote(order.fulfillmentNote ?? '');
  };

  const handleSaveOrderModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrderModal) return;
    setSavingOrderModal(true);
    try {
      await rozzorApi.updateOpsOrder(activeOrderModal.id, {
        status: editOrderStatus,
        trackingCarrier: editTrackingCarrier.trim(),
        trackingNumber: editTrackingNumber.trim(),
        trackingUrl: editTrackingUrl.trim(),
        fulfillmentNote: editFulfillmentNote.trim(),
      });
      showToast(`Order ${activeOrderModal.orderNumber} updated.`, 'success');
      setActiveOrderModal(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update order.', 'error');
    } finally {
      setSavingOrderModal(false);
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
          {activeTab === 'overview' && (() => {
            const chartSalesData = salesSeries.map((pt) => ({
              ...pt,
              label: new Date(`${pt.date}T00:00:00Z`).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              }),
            }));
            const chartStatusData = orderStatusBreakdown.map((item) => ({
              status: ORDER_STATUS_LABELS[item.status],
              count: item.count,
              valueInr: item.valueInr,
            }));
            const chartCategoryData = categoryBreakdown.map((c) => ({
              name: CATEGORY_LABELS[c.slug].replace("Men's Clothing & Fabrics", "Men's Fabrics"),
              stockUnits: c.stockUnits,
              productCount: c.productCount,
            }));

            return (
              <div className="space-y-8">
                {/* 8 Real KPI Cards */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    {
                      label: 'Total Sales Revenue',
                      value: formatInr(metrics.totalSalesRevenueInr),
                      sub: 'Excludes cancelled orders',
                    },
                    {
                      label: 'Total Orders',
                      value: metrics.totalOrders,
                      sub: `${metrics.cancelledOrders} cancelled`,
                    },
                    {
                      label: 'Registered Customers',
                      value: metrics.totalRegisteredCustomers,
                      sub: 'Verified & active accounts',
                    },
                    {
                      label: 'Total Products',
                      value: metrics.totalProducts,
                      sub: `${metrics.activeProducts} active on storefront`,
                    },
                    {
                      label: 'Pending Orders',
                      value: metrics.pendingOrders,
                      sub: 'Awaiting fulfillment',
                    },
                    {
                      label: 'Completed Orders',
                      value: metrics.completedOrders,
                      sub: 'Delivered orders',
                    },
                    {
                      label: 'Low-Stock Alerts',
                      value: metrics.lowStockItems,
                      sub: 'At or below threshold',
                    },
                    {
                      label: 'Approved Live Offers',
                      value: metrics.approvedPromotions,
                      sub: 'Active promotions',
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-charcoal-light bg-charcoal-dark p-5"
                    >
                      <p className="text-xs text-silver-muted">{stat.label}</p>
                      <p className="mt-2 font-mono-tabular text-2xl font-semibold text-platinum">
                        {stat.value}
                      </p>
                      <p className="mt-1 text-[11px] text-silver-dim">{stat.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Sales Performance Chart + Order Status Breakdown */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-xl font-semibold text-platinum">
                          Sales Performance
                        </h2>
                        <p className="text-xs text-silver-muted">
                          Real daily revenue from non-cancelled database orders.
                        </p>
                      </div>
                    </div>
                    {chartSalesData.length === 0 ? (
                      <div className="flex h-60 items-center justify-center rounded-lg border border-charcoal bg-jet/50 px-6 text-center text-xs text-silver-muted">
                        No non-cancelled orders recorded yet. Sales trends will appear automatically as orders are placed.
                      </div>
                    ) : (
                      <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartSalesData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <defs>
                              <linearGradient id="rozzorRevFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#d4d4d8" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="#d4d4d8" stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                            <XAxis
                              dataKey="label"
                              tick={{ fill: '#a1a1aa', fontSize: 11 }}
                              axisLine={{ stroke: '#3f3f46' }}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fill: '#a1a1aa', fontSize: 11 }}
                              axisLine={{ stroke: '#3f3f46' }}
                              tickLine={false}
                              tickFormatter={(v) => `₹${v}`}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#111111',
                                borderColor: '#3f3f46',
                                borderRadius: 10,
                                color: '#f4f4f5',
                                fontSize: 12,
                              }}
                              formatter={(value) => [formatInr(Number(value ?? 0)), 'Revenue']}
                            />
                            <Area
                              type="monotone"
                              dataKey="revenueInr"
                              stroke="#f4f4f5"
                              strokeWidth={2}
                              fill="url(#rozzorRevFill)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </section>

                  <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                    <div className="mb-4">
                      <h2 className="font-display text-xl font-semibold text-platinum">
                        Orders by Status
                      </h2>
                      <p className="text-xs text-silver-muted">
                        Live distribution across fulfillment milestones.
                      </p>
                    </div>
                    {metrics.totalOrders === 0 ? (
                      <div className="flex h-60 items-center justify-center rounded-lg border border-charcoal bg-jet/50 px-6 text-center text-xs text-silver-muted">
                        No orders recorded yet.
                      </div>
                    ) : (
                      <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={chartStatusData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                            <XAxis
                              dataKey="status"
                              tick={{ fill: '#a1a1aa', fontSize: 10 }}
                              axisLine={{ stroke: '#3f3f46' }}
                              tickLine={false}
                              interval={0}
                              tickFormatter={(v: string) =>
                                v.length > 11 ? `${v.slice(0, 10)}…` : v
                              }
                            />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fill: '#a1a1aa', fontSize: 11 }}
                              axisLine={{ stroke: '#3f3f46' }}
                              tickLine={false}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#111111',
                                borderColor: '#3f3f46',
                                borderRadius: 10,
                                color: '#f4f4f5',
                                fontSize: 12,
                              }}
                            />
                            <Bar dataKey="count" name="Orders" fill="#e4e4e7" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </section>
                </div>

                {/* Recent Orders + Inventory Chart */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-xl font-semibold text-platinum">
                          Recent Orders
                        </h2>
                        <p className="mt-0.5 text-xs text-silver-muted">
                          Total revenue: {formatInr(metrics.totalSalesRevenueInr)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-semibold text-silver hover:text-platinum cursor-pointer"
                      >
                        View all →
                      </button>
                    </div>
                    <div className="mt-4 divide-y divide-charcoal text-sm">
                      {orders.length === 0 ? (
                        <p className="py-6 text-xs text-silver-muted">No orders recorded yet.</p>
                      ) : (
                        orders.slice(0, 5).map((order) => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => openOrderModal(order)}
                            className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-charcoal/40 cursor-pointer"
                          >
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
                                <p className="font-mono-tabular text-[11px] text-silver-bright">
                                  -{formatInr(order.discountInr)} offer
                                </p>
                              )}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </section>

                  <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                    <h2 className="font-display text-xl font-semibold text-platinum">
                      Confirmed Category Stock
                    </h2>
                    <div className="mt-4 h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={chartCategoryData}
                          layout="vertical"
                          margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                          <XAxis
                            type="number"
                            tick={{ fill: '#a1a1aa', fontSize: 11 }}
                            axisLine={{ stroke: '#3f3f46' }}
                            tickLine={false}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={120}
                            tick={{ fill: '#d4d4d8', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#111111',
                              borderColor: '#3f3f46',
                              borderRadius: 10,
                              color: '#f4f4f5',
                              fontSize: 12,
                            }}
                          />
                          <Bar
                            dataKey="stockUnits"
                            name="Stock Units"
                            fill="#a1a1aa"
                            radius={[0, 6, 6, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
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
            );
          })()}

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
                                  {!isGuest && cust.createdAt
                                    ? ` · Joined ${new Date(cust.createdAt).toLocaleDateString('en-IN', {
                                        day: 'numeric',
                                        month: 'short',
                                        year: 'numeric',
                                      })}`
                                    : ''}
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

          {activeTab === 'products' && (() => {
            const pq = productSearch.trim().toLowerCase();
            const filteredAdminProducts = products.filter((p) => {
              if (productCategoryFilter !== 'all' && p.categorySlug !== productCategoryFilter) {
                return false;
              }
              if (!pq) return true;
              return (
                p.name.toLowerCase().includes(pq) ||
                p.sku.toLowerCase().includes(pq) ||
                p.subcategory.toLowerCase().includes(pq)
              );
            });

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-charcoal-light bg-charcoal-dark p-5">
                  <div className="flex flex-1 flex-wrap items-center gap-3">
                    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search products or SKU..."
                        className="h-10 w-full rounded-lg border border-charcoal-light bg-jet pl-9 pr-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                      />
                    </div>
                    <select
                      value={productCategoryFilter}
                      onChange={(e) =>
                        setProductCategoryFilter(e.target.value as CategorySlug | 'all')
                      }
                      aria-label="Filter products by category"
                      className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum focus:border-silver focus:outline-none"
                    >
                      <option value="all">All Categories</option>
                      {(Object.keys(CATEGORY_LABELS) as CategorySlug[]).map((slug) => (
                        <option key={slug} value={slug}>
                          {CATEGORY_LABELS[slug]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateProductModal}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add New Product</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                      <tr>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3 text-right">Price</th>
                        <th className="px-4 py-3 text-center">Stock</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Placement</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal">
                      {filteredAdminProducts.map((product) => {
                        const isLow =
                          product.stockQuantity > 0 &&
                          product.stockQuantity <= product.lowStockThreshold;
                        const hasDirectDiscount =
                          typeof product.discountPriceInr === 'number' &&
                          product.discountPriceInr < product.basePriceInr;
                        return (
                          <tr key={product.id} className="hover:bg-charcoal/40">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-charcoal bg-jet">
                                  {product.images[0] ? (
                                    <img
                                      src={product.images[0]}
                                      alt=""
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-silver-dim">
                                      <Package className="h-4 w-4" />
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <p className="font-medium text-platinum">{product.name}</p>
                                  <p className="font-mono-tabular text-[11px] text-silver-muted">
                                    {product.sku} · {product.variants.length} variant(s)
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-silver-muted">
                              {CATEGORY_LABELS[product.categorySlug]}
                            </td>
                            <td className="px-4 py-3 text-right font-mono-tabular">
                              {hasDirectDiscount ? (
                                <div>
                                  <span className="font-semibold text-platinum">
                                    {formatInr(product.discountPriceInr!)}
                                  </span>
                                  <span className="ml-1.5 text-[11px] text-silver-dim line-through">
                                    {formatInr(product.basePriceInr)}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-platinum">
                                  {formatInr(product.basePriceInr)}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleAdjustStock(product, -1)}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-charcoal-light bg-jet text-silver hover:bg-charcoal cursor-pointer"
                                  aria-label={`Decrease stock for ${product.name}`}
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span
                                  className={`min-w-[34px] text-center font-mono-tabular text-xs font-semibold ${
                                    product.stockQuantity === 0
                                      ? 'text-silver-dim'
                                      : isLow
                                        ? 'text-silver-bright underline'
                                        : 'text-platinum'
                                  }`}
                                >
                                  {product.stockQuantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleAdjustStock(product, 1)}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-charcoal-light bg-jet text-silver hover:bg-charcoal cursor-pointer"
                                  aria-label={`Increase stock for ${product.name}`}
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                                  product.status === 'active'
                                    ? 'bg-silver text-jet'
                                    : 'border border-charcoal-light bg-jet text-silver-muted'
                                }`}
                              >
                                {product.status}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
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
                                    className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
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
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditProductModal(product)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-charcoal-light bg-jet text-silver-light hover:bg-charcoal cursor-pointer"
                                  aria-label={`Edit ${product.name}`}
                                  title="Edit product"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTargetProduct(product)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-charcoal-light bg-jet text-silver-muted hover:border-silver hover:text-platinum cursor-pointer"
                                  aria-label={`Delete ${product.name}`}
                                  title="Delete product"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredAdminProducts.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-xs text-silver-muted">
                            No products match your search or category filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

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

          {activeTab === 'orders' && (() => {
            const oq = orderSearch.trim().toLowerCase();
            const filteredOrders = orders.filter((o) => {
              if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
              if (!oq) return true;
              return (
                o.orderNumber.toLowerCase().includes(oq) ||
                o.customerName.toLowerCase().includes(oq) ||
                o.customerEmail.toLowerCase().includes(oq) ||
                (o.trackingNumber ?? '').toLowerCase().includes(oq)
              );
            });

            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-charcoal-light bg-charcoal-dark p-5">
                  <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order #, customer, email, or tracking ID..."
                      className="h-10 w-full rounded-lg border border-charcoal-light bg-jet pl-9 pr-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', ...(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[])] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOrderStatusFilter(st)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            orderStatusFilter === st
                              ? 'bg-silver text-jet font-semibold'
                              : 'border border-charcoal-light bg-jet text-silver-muted hover:text-platinum'
                          }`}
                        >
                          {st === 'all' ? 'All' : ORDER_STATUS_LABELS[st]}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                      <tr>
                        <th className="px-4 py-3">Order</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3">Tracking</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal">
                      {filteredOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-charcoal/40">
                          <td className="px-4 py-3">
                            <p className="font-mono-tabular text-xs font-medium text-platinum">
                              {order.orderNumber}
                            </p>
                            <p className="text-[11px] text-silver-dim">
                              {new Date(order.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </p>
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
                            {order.trackingNumber ? (
                              <div>
                                <p className="font-mono-tabular text-platinum">
                                  {order.trackingNumber}
                                </p>
                                {order.trackingCarrier && (
                                  <p className="text-[11px] text-silver-dim">
                                    {order.trackingCarrier}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-silver-dim">Not added</span>
                            )}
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
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openOrderModal(order)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-charcoal-light bg-jet px-3 py-1.5 text-xs font-semibold text-platinum hover:bg-charcoal cursor-pointer"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              <span>Details / Tracking</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredOrders.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-xs text-silver-muted">
                            No orders matched your filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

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

          {activeTab === 'coupons' && <CeoCouponsPanel />}

          {activeTab === 'announcements' && <CeoAnnouncementsPanel />}

          {activeTab === 'payments_shipping' && (
            <CeoPaymentsAndShippingPanel settings={settings} onSaved={loadAll} />
          )}

          {activeTab === 'reports' && <CeoBusinessReportsPanel />}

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
                    <div>/supabase/migrations/0003_rozzor_email_otp.sql</div>
                    <div>/supabase/migrations/0004_rozzor_advanced_ecommerce.sql</div>
                    <div className="text-silver-muted">Optional demo: /supabase/seed_demo.sql</div>
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingProductId ? 'Edit product' : 'Add product'}
        >
          <button
            type="button"
            className="fixed inset-0 bg-jet-deep/80 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setProductModalOpen(false)}
            aria-label="Close product modal backdrop"
          />
          <form
            onSubmit={handleSaveProductModal}
            className="relative z-10 max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-charcoal-light bg-charcoal-dark p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-charcoal pb-4">
              <h2 className="font-display text-2xl font-semibold text-platinum">
                {editingProductId ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-silver-muted hover:bg-charcoal hover:text-platinum cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-silver-light">Product Name *</label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">SKU *</label>
                <input
                  type="text"
                  required
                  value={prodSku}
                  onChange={(e) => setProdSku(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm text-platinum uppercase focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">Category *</label>
                <select
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value as CategorySlug)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                >
                  {(Object.keys(CATEGORY_LABELS) as CategorySlug[]).map((slug) => (
                    <option key={slug} value={slug}>
                      {CATEGORY_LABELS[slug]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">Subcategory *</label>
                <input
                  type="text"
                  required
                  value={prodSubcat}
                  onChange={(e) => setProdSubcat(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">Base Price (INR) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  step="1"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">
                  Discounted Price (INR, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={prodDiscountPrice}
                  onChange={(e) => setProdDiscountPrice(e.target.value)}
                  placeholder="Leave empty for no direct discount"
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">Stock Quantity *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">Low-Stock Threshold</label>
                <input
                  type="number"
                  min={0}
                  value={prodLowStockThreshold}
                  onChange={(e) => setProdLowStockThreshold(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">Unit Label</label>
                <input
                  type="text"
                  value={prodUnit}
                  onChange={(e) => setProdUnit(e.target.value)}
                  placeholder="Per piece / Per metre"
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">Availability Status</label>
                <select
                  value={prodStatus}
                  onChange={(e) => setProdStatus(e.target.value as ProductStatus)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                >
                  <option value="active">Active (Visible on Storefront)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="archived">Archived (Unavailable)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-silver-light">Description</label>
                <textarea
                  rows={3}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 border-t border-charcoal pt-4 text-xs">
              <label className="inline-flex items-center gap-2 text-platinum cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodFeatured}
                  onChange={(e) => setProdFeatured(e.target.checked)}
                  className="accent-silver"
                />
                Featured product
              </label>
              <label className="inline-flex items-center gap-2 text-platinum cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodNewArrival}
                  onChange={(e) => setProdNewArrival(e.target.checked)}
                  className="accent-silver"
                />
                New arrival
              </label>
              <label className="inline-flex items-center gap-2 text-platinum cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodPopular}
                  onChange={(e) => setProdPopular(e.target.checked)}
                  className="accent-silver"
                />
                Mark popular
              </label>
            </div>

            {/* Product Images Manager + Upload */}
            <div className="mt-5 border-t border-charcoal pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-platinum">
                  <ImageIcon className="h-4 w-4 text-silver" />
                  Product Images ({prodImages.length})
                </h3>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-charcoal-light bg-jet px-3 py-1.5 text-xs font-semibold text-platinum hover:bg-charcoal">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{prodUploadingImage ? 'Uploading…' : 'Upload PNG/JPG/WebP'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={prodUploadingImage}
                    onChange={(e) => void handleUploadProductImage(e)}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={prodNewImageUrl}
                  onChange={(e) => setProdNewImageUrl(e.target.value)}
                  placeholder="Or paste image URL (/assets/... or https://...)"
                  className="h-9 flex-1 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="rounded-lg border border-charcoal-light bg-jet px-3 text-xs font-semibold text-platinum hover:bg-charcoal cursor-pointer"
                >
                  Add URL
                </button>
              </div>
              {prodImages.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {prodImages.map((img, idx) => (
                    <div
                      key={`${img}-${idx}`}
                      className="group relative h-20 w-20 overflow-hidden rounded-lg border border-charcoal-light bg-jet"
                    >
                      <img src={img} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setProdImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-jet/90 text-platinum hover:bg-silver hover:text-jet cursor-pointer"
                        aria-label="Remove image"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Variants Manager */}
            <div className="mt-5 border-t border-charcoal pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-platinum">
                  Sizes &amp; Colours ({prodVariants.length})
                </h3>
                <button
                  type="button"
                  onClick={handleAddVariantRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-charcoal-light bg-jet px-3 py-1.5 text-xs font-semibold text-platinum hover:bg-charcoal cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Variant
                </button>
              </div>
              <div className="mt-3 space-y-2.5">
                {prodVariants.map((variant, idx) => (
                  <div
                    key={variant.id ?? `new-var-${idx}`}
                    className="grid gap-2 rounded-xl border border-charcoal bg-jet p-3 sm:grid-cols-6"
                  >
                    <input
                      type="text"
                      value={variant.size}
                      onChange={(e) =>
                        setProdVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, size: e.target.value } : v))
                        )
                      }
                      placeholder="Size (M, L)"
                      className="h-9 rounded border border-charcoal-light bg-charcoal-dark px-2 text-xs text-platinum focus:border-silver focus:outline-none"
                    />
                    <input
                      type="text"
                      value={variant.colorName}
                      onChange={(e) =>
                        setProdVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, colorName: e.target.value } : v))
                        )
                      }
                      placeholder="Colour name"
                      className="h-9 rounded border border-charcoal-light bg-charcoal-dark px-2 text-xs text-platinum focus:border-silver focus:outline-none"
                    />
                    <input
                      type="color"
                      value={variant.colorHex || '#111111'}
                      onChange={(e) =>
                        setProdVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, colorHex: e.target.value } : v))
                        )
                      }
                      aria-label="Colour swatch"
                      className="h-9 w-full rounded border border-charcoal-light bg-charcoal-dark p-1 cursor-pointer"
                    />
                    <input
                      type="number"
                      min={0}
                      value={variant.priceInr}
                      onChange={(e) =>
                        setProdVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, priceInr: Number(e.target.value) } : v
                          )
                        )
                      }
                      placeholder="Price ₹"
                      className="h-9 rounded border border-charcoal-light bg-charcoal-dark px-2 font-mono-tabular text-xs text-platinum focus:border-silver focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={variant.stockQuantity}
                      onChange={(e) =>
                        setProdVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, stockQuantity: Number(e.target.value) } : v
                          )
                        )
                      }
                      placeholder="Stock"
                      className="h-9 rounded border border-charcoal-light bg-charcoal-dark px-2 font-mono-tabular text-xs text-platinum focus:border-silver focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setProdVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="inline-flex h-9 items-center justify-center rounded border border-charcoal-light bg-charcoal-dark text-xs text-silver-muted hover:text-platinum cursor-pointer"
                      aria-label="Remove variant"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-charcoal pt-4">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-lg border border-charcoal-light bg-jet px-4 py-2 text-xs font-semibold text-silver-light hover:bg-charcoal cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={prodSaving}
                className="rounded-lg bg-silver px-5 py-2 text-xs font-semibold text-jet hover:bg-platinum disabled:opacity-50 cursor-pointer"
              >
                {prodSaving
                  ? 'Saving…'
                  : editingProductId
                    ? 'Save Changes'
                    : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Product Confirmation Modal */}
      {deleteTargetProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete product"
        >
          <button
            type="button"
            className="fixed inset-0 bg-jet-deep/80 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setDeleteTargetProduct(null)}
            aria-label="Close delete confirmation"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-charcoal-light bg-charcoal-dark p-6 shadow-2xl">
            <h2 className="font-display text-xl font-semibold text-platinum">
              Delete Product?
            </h2>
            <p className="mt-2 text-sm text-silver-muted">
              This will permanently remove{' '}
              <strong className="text-platinum">{deleteTargetProduct.name}</strong> (
              {deleteTargetProduct.sku}) from your catalogue and wishlists.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTargetProduct(null)}
                className="rounded-lg border border-charcoal-light bg-jet px-4 py-2 text-xs font-semibold text-silver-light hover:bg-charcoal cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingProduct}
                onClick={() => void handleConfirmDeleteProduct()}
                className="rounded-lg bg-silver px-4 py-2 text-xs font-semibold text-jet hover:bg-platinum disabled:opacity-50 cursor-pointer"
              >
                {deletingProduct ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Details & Tracking Modal */}
      {activeOrderModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Order details for ${activeOrderModal.orderNumber}`}
        >
          <button
            type="button"
            className="fixed inset-0 bg-jet-deep/80 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setActiveOrderModal(null)}
            aria-label="Close order modal"
          />
          <form
            onSubmit={handleSaveOrderModal}
            className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-charcoal-light bg-charcoal-dark p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-charcoal pb-4">
              <div>
                <p className="font-mono-tabular text-xs font-semibold text-silver">
                  {activeOrderModal.orderNumber}
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-semibold text-platinum">
                  {activeOrderModal.customerName}
                </h2>
                <p className="mt-0.5 text-xs text-silver-muted">
                  {activeOrderModal.customerEmail}
                  {activeOrderModal.customerPhone ? ` · ${activeOrderModal.customerPhone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrderModal(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-silver-muted hover:bg-charcoal hover:text-platinum cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-charcoal bg-jet p-4 text-xs">
              <p className="font-semibold text-platinum">Shipping Address</p>
              <p className="mt-1 text-silver-muted">{activeOrderModal.shippingAddress}</p>
              <p className="mt-2 text-silver-dim">
                Customer order history:{' '}
                <strong className="text-platinum">
                  {
                    orders.filter(
                      (o) =>
                        (activeOrderModal.customerId && o.customerId === activeOrderModal.customerId) ||
                        o.customerEmail.toLowerCase() === activeOrderModal.customerEmail.toLowerCase()
                    ).length
                  }{' '}
                  order(s)
                </strong>
              </p>
            </div>

            <div className="mt-4 divide-y divide-charcoal rounded-xl border border-charcoal bg-jet px-4 text-xs">
              {activeOrderModal.items.map((item, idx) => (
                <div key={idx} className="flex justify-between gap-4 py-3">
                  <div>
                    <p className="font-medium text-platinum">{item.productName}</p>
                    <p className="text-silver-muted">
                      {item.variantLabel} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold text-platinum">
                    {formatInr(item.lineTotalInr)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between py-3 text-sm font-semibold text-platinum">
                <span>Total</span>
                <span className="font-mono-tabular">
                  {formatInr(activeOrderModal.totalInr ?? activeOrderModal.subtotalInr)}
                </span>
              </div>
            </div>

            <div className="mt-5 grid gap-4 border-t border-charcoal pt-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-silver-light">Order Status</label>
                <select
                  value={editOrderStatus}
                  onChange={(e) => setEditOrderStatus(e.target.value as OrderStatus)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                >
                  {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">
                  Courier / Carrier Name
                </label>
                <input
                  type="text"
                  value={editTrackingCarrier}
                  onChange={(e) => setEditTrackingCarrier(e.target.value)}
                  placeholder="e.g. Delhivery, Blue Dart, DTDC"
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-silver-light">
                  Tracking Number / AWB
                </label>
                <input
                  type="text"
                  value={editTrackingNumber}
                  onChange={(e) => setEditTrackingNumber(e.target.value)}
                  placeholder="Enter genuine tracking ID"
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-silver-light">
                  <span>Tracking URL (https://)</span>
                  <ExternalLink className="h-3 w-3 text-silver-dim" />
                </label>
                <input
                  type="url"
                  value={editTrackingUrl}
                  onChange={(e) => setEditTrackingUrl(e.target.value)}
                  placeholder="https://carrier.example/track/AWB123"
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-silver-light">
                  Fulfillment Note (visible to customer)
                </label>
                <input
                  type="text"
                  value={editFulfillmentNote}
                  onChange={(e) => setEditFulfillmentNote(e.target.value)}
                  placeholder="Optional dispatch note"
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-charcoal pt-4">
              <button
                type="button"
                onClick={() => setActiveOrderModal(null)}
                className="rounded-lg border border-charcoal-light bg-jet px-4 py-2 text-xs font-semibold text-silver-light hover:bg-charcoal cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={savingOrderModal}
                className="rounded-lg bg-silver px-5 py-2 text-xs font-semibold text-jet hover:bg-platinum disabled:opacity-50 cursor-pointer"
              >
                {savingOrderModal ? 'Saving…' : 'Save Status & Tracking'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalShell>
  );
}
