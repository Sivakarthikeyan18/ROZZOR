export type RwRole = 'owner' | 'manager' | 'billing' | 'restocking';

export type StockStatus = 'healthy' | 'low' | 'out';

export type RwCurrency = 'INR' | 'USD' | 'EUR' | 'GBP';

export type RwTabId =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'categories'
  | 'suppliers'
  | 'stock'
  | 'alerts'
  | 'purchases'
  | 'sales'
  | 'operations'
  | 'reports'
  | 'insights'
  | 'intake'
  | 'settings';

export interface RwCategory {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface RwSupplier {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  createdAt: string;
}

export interface RwProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  description: string;
  categoryId: string;
  supplierId: string;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  minStock: number;
  gstRate: number;
  baseUnit: string;
  lastMovementAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RwProductUnit {
  id: string;
  productId: string;
  unitName: string;
  baseUnits: number;
}

export interface RwCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  createdAt: string;
}

export interface RwPurchaseItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  lineTotal: number;
}

export interface RwPurchase {
  id: string;
  reference: string;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  total: number;
  notes: string;
  createdAt: string;
  items: RwPurchaseItem[];
}

export interface RwSaleItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitName: string;
  displayQuantity: number;
  unitPrice: number;
  unitCost: number;
  gstRate: number;
  gstAmount: number;
  lineTotal: number;
}

export interface RwSale {
  id: string;
  reference: string;
  saleDate: string;
  subtotal: number;
  discountAmount: number;
  gstTotal: number;
  total: number;
  costTotal: number;
  customerName: string;
  customerPhone: string;
  billedByRole: RwRole;
  notes: string;
  createdAt: string;
  items: RwSaleItem[];
}

export interface RwStockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: 'initial' | 'purchase' | 'sale' | 'adjustment' | 'return_in' | 'return_out' | 'reconciliation';
  quantityChange: number;
  quantityAfter: number;
  reference: string;
  reason: string;
  createdAt: string;
}

export interface RwReturn {
  id: string;
  reference: string;
  returnType: 'customer' | 'supplier';
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitAmount: number;
  total: number;
  counterparty: string;
  reason: string;
  createdAt: string;
}

export interface RwStockCountRecord {
  id: string;
  reference: string;
  appliedAt: string;
  discrepanciesCount: number;
  summary: string;
}

export interface RwExpense {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  notes: string;
  createdAt: string;
}

export interface RwActivityLog {
  id: string;
  actorRole: RwRole;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface RwCurrencyLog {
  id: string;
  fromCurrency: RwCurrency;
  toCurrency: RwCurrency;
  rate: number;
  convertedAt: string;
}

export interface RwSettings {
  shopName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  gstin: string;
  currency: RwCurrency;
  defaultMinStock: number;
}

export interface RwState {
  version: number;
  settings: RwSettings;
  categories: RwCategory[];
  suppliers: RwSupplier[];
  products: RwProduct[];
  productUnits: RwProductUnit[];
  customers: RwCustomer[];
  purchases: RwPurchase[];
  sales: RwSale[];
  movements: RwStockMovement[];
  returns: RwReturn[];
  stockCounts: RwStockCountRecord[];
  expenses: RwExpense[];
  activity: RwActivityLog[];
  currencyLogs: RwCurrencyLog[];
}

export interface RwParsedInvoiceLine {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
  sellingPrice: string;
  sku: string;
  barcode: string;
  productId: string;
  categoryId: string;
  confidence: 'matched' | 'review';
}

export const RW_ROLE_LABELS: Record<RwRole, string> = {
  owner: 'CEO / Owner',
  manager: 'Manager',
  billing: 'Billing Staff',
  restocking: 'Restocking Staff',
};

export const RW_ROLE_DISCOUNT_LIMIT_PERCENT: Record<RwRole, number> = {
  owner: 100,
  manager: 100,
  billing: 5,
  restocking: 0,
};

export const RW_ROLE_ALLOWED_TABS: Record<RwRole, RwTabId[]> = {
  owner: [
    'dashboard',
    'pos',
    'products',
    'categories',
    'suppliers',
    'stock',
    'alerts',
    'purchases',
    'sales',
    'operations',
    'reports',
    'insights',
    'intake',
    'settings',
  ],
  manager: [
    'dashboard',
    'pos',
    'products',
    'categories',
    'suppliers',
    'stock',
    'alerts',
    'purchases',
    'sales',
    'operations',
    'reports',
    'insights',
    'intake',
  ],
  billing: ['dashboard', 'pos', 'sales', 'alerts', 'operations'],
  restocking: ['dashboard', 'products', 'suppliers', 'stock', 'alerts', 'purchases', 'intake', 'insights'],
};
