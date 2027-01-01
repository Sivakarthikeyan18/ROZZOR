import { useCallback, useEffect, useState } from 'react';
import type {
  RwCategory,
  RwCurrency,
  RwCustomer,
  RwExpense,
  RwProduct,
  RwProductUnit,
  RwPurchase,
  RwRole,
  RwSale,
  RwSaleItem,
  RwSettings,
  RwState,
  RwStockMovement,
  RwSupplier,
} from './types.ts';
import { RW_ROLE_DISCOUNT_LIMIT_PERCENT } from './types.ts';
import { createSeedState } from './seed.ts';
import { makeId, makeReference, normalizePhone, sha256Hex, todayISO } from './utils.ts';

const STORAGE_KEY = 'rozzorwise_state_v1';
const ROLE_KEY = 'rozzorwise_role_v1';

function loadState(): RwState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as RwState;
    if (!parsed || !Array.isArray(parsed.products) || !parsed.settings) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export interface BackupEnvelope {
  app: 'ROZZORWise';
  version: number;
  exportedAt: string;
  checksumSha256: string;
  payload: RwState;
}

export function useRozzorWise() {
  const [state, setState] = useState<RwState>(loadState);
  const [role, setRoleState] = useState<RwRole>(() => {
    try {
      const saved = window.localStorage.getItem(ROLE_KEY) as RwRole | null;
      if (saved && saved in RW_ROLE_DISCOUNT_LIMIT_PERCENT) return saved;
    } catch {
      // ignore
    }
    return 'owner';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  const setRole = useCallback((next: RwRole) => {
    setRoleState(next);
    try {
      window.localStorage.setItem(ROLE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const appendLog = (prev: RwState, action: string, entity: string, details: string) => [
    {
      id: makeId('act'),
      actorRole: role,
      action,
      entity,
      details,
      createdAt: new Date().toISOString(),
    },
    ...prev.activity.slice(0, 499),
  ];

  // Settings
  const updateSettings = useCallback(
    (patch: Partial<RwSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        activity: appendLog(prev, 'SETTINGS_UPDATED', 'Settings', 'Updated shop configuration'),
      }));
    },
    [role]
  );

  // Categories
  const saveCategory = useCallback(
    (input: { id?: string; name: string; description: string }) => {
      const now = new Date().toISOString();
      setState((prev) => {
        if (input.id) {
          return {
            ...prev,
            categories: prev.categories.map((c) =>
              c.id === input.id ? { ...c, name: input.name.trim(), description: input.description.trim() } : c
            ),
            activity: appendLog(prev, 'CATEGORY_UPDATED', 'Categories', input.name.trim()),
          };
        }
        const next: RwCategory = {
          id: makeId('cat'),
          name: input.name.trim(),
          description: input.description.trim(),
          createdAt: now,
        };
        return {
          ...prev,
          categories: [...prev.categories, next],
          activity: appendLog(prev, 'CATEGORY_CREATED', 'Categories', next.name),
        };
      });
    },
    [role]
  );

  const deleteCategory = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.categories.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          categories: prev.categories.filter((c) => c.id !== id),
          products: prev.products.map((p) => (p.categoryId === id ? { ...p, categoryId: '' } : p)),
          activity: appendLog(prev, 'CATEGORY_DELETED', 'Categories', target.name),
        };
      });
    },
    [role]
  );

  // Suppliers
  const saveSupplier = useCallback(
    (input: Omit<RwSupplier, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      setState((prev) => {
        if (input.id) {
          return {
            ...prev,
            suppliers: prev.suppliers.map((s) =>
              s.id === input.id ? { ...s, ...input, id: s.id, createdAt: s.createdAt } : s
            ),
            activity: appendLog(prev, 'SUPPLIER_UPDATED', 'Suppliers', input.name.trim()),
          };
        }
        const next: RwSupplier = {
          id: makeId('sup'),
          code: input.code.trim() || `SUP-${String(prev.suppliers.length + 1).padStart(3, '0')}`,
          name: input.name.trim(),
          contactPerson: input.contactPerson.trim(),
          phone: input.phone.trim(),
          email: input.email.trim(),
          address: input.address.trim(),
          createdAt: now,
        };
        return {
          ...prev,
          suppliers: [...prev.suppliers, next],
          activity: appendLog(prev, 'SUPPLIER_CREATED', 'Suppliers', next.name),
        };
      });
    },
    [role]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.suppliers.find((s) => s.id === id);
        if (!target) return prev;
        return {
          ...prev,
          suppliers: prev.suppliers.filter((s) => s.id !== id),
          products: prev.products.map((p) => (p.supplierId === id ? { ...p, supplierId: '' } : p)),
          activity: appendLog(prev, 'SUPPLIER_DELETED', 'Suppliers', target.name),
        };
      });
    },
    [role]
  );

  // Products
  const saveProduct = useCallback(
    (input: Omit<RwProduct, 'id' | 'createdAt' | 'updatedAt' | 'lastMovementAt'> & { id?: string }): string => {
      const now = new Date().toISOString();
      let createdId = input.id ?? makeId('rw-p');
      setState((prev) => {
        if (input.id) {
          return {
            ...prev,
            products: prev.products.map((p) =>
              p.id === input.id
                ? {
                    ...p,
                    ...input,
                    id: p.id,
                    createdAt: p.createdAt,
                    lastMovementAt: p.lastMovementAt,
                    updatedAt: now,
                  }
                : p
            ),
            activity: appendLog(prev, 'PRODUCT_UPDATED', 'Products', `${input.name} (${input.sku})`),
          };
        }
        const next: RwProduct = {
          ...input,
          id: createdId,
          lastMovementAt: input.quantity > 0 ? now : null,
          createdAt: now,
          updatedAt: now,
        };
        const nextMovements =
          next.quantity > 0
            ? [
                {
                  id: makeId('mv'),
                  productId: next.id,
                  productName: next.name,
                  sku: next.sku,
                  type: 'initial' as const,
                  quantityChange: next.quantity,
                  quantityAfter: next.quantity,
                  reference: 'OPENING',
                  reason: 'Opening stock balance',
                  createdAt: now,
                },
                ...prev.movements,
              ]
            : prev.movements;
        return {
          ...prev,
          products: [next, ...prev.products],
          movements: nextMovements,
          activity: appendLog(prev, 'PRODUCT_CREATED', 'Products', `${next.name} (${next.sku})`),
        };
      });
      return createdId;
    },
    [role]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.products.find((p) => p.id === id);
        if (!target) return prev;
        return {
          ...prev,
          products: prev.products.filter((p) => p.id !== id),
          productUnits: prev.productUnits.filter((u) => u.productId !== id),
          activity: appendLog(prev, 'PRODUCT_DELETED', 'Products', `${target.name} (${target.sku})`),
        };
      });
    },
    [role]
  );

  // Stock adjustment
  const adjustStock = useCallback(
    (productId: string, newQuantity: number, reason: string) => {
      const qty = Math.max(0, Math.round(newQuantity));
      const now = new Date().toISOString();
      setState((prev) => {
        const product = prev.products.find((p) => p.id === productId);
        if (!product) return prev;
        const delta = qty - product.quantity;
        if (delta === 0) return prev;
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId ? { ...p, quantity: qty, lastMovementAt: now, updatedAt: now } : p
          ),
          movements: [
            {
              id: makeId('mv'),
              productId,
              productName: product.name,
              sku: product.sku,
              type: 'adjustment',
              quantityChange: delta,
              quantityAfter: qty,
              reference: 'MANUAL-ADJ',
              reason: reason.trim() || 'Manual stock adjustment',
              createdAt: now,
            },
            ...prev.movements,
          ],
          activity: appendLog(
            prev,
            'STOCK_ADJUSTED',
            'Stock',
            `${product.name}: ${product.quantity} → ${qty} (${reason.trim() || 'Manual'})`
          ),
        };
      });
    },
    [role]
  );

  // Customers (duplicate phone protection)
  const addCustomer = useCallback(
    (name: string, phone: string, email = ''): { customer?: RwCustomer; error?: string } => {
      const cleanName = name.trim();
      const normPhone = normalizePhone(phone);
      if (!cleanName) return { error: 'Customer name is required.' };
      if (normPhone) {
        const dup = state.customers.find((c) => normalizePhone(c.phone) === normPhone);
        if (dup) return { error: `A customer with this phone already exists (${dup.name}).` };
      }
      const next: RwCustomer = {
        id: makeId('cu'),
        name: cleanName,
        phone: phone.trim(),
        email: email.trim(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        customers: [next, ...prev.customers],
        activity: appendLog(prev, 'CUSTOMER_ADDED', 'Customers', `${next.name} (${next.phone || 'no phone'})`),
      }));
      return { customer: next };
    },
    [role, state.customers]
  );

  // Alternate product units
  const saveProductUnit = useCallback(
    (productId: string, unitName: string, baseUnits: number) => {
      const clean = unitName.trim();
      const factor = Math.max(1, Math.round(baseUnits));
      if (!clean) return;
      setState((prev) => {
        const existing = prev.productUnits.find(
          (u) => u.productId === productId && u.unitName.toLowerCase() === clean.toLowerCase()
        );
        const nextUnits: RwProductUnit[] = existing
          ? prev.productUnits.map((u) => (u.id === existing.id ? { ...u, unitName: clean, baseUnits: factor } : u))
          : [...prev.productUnits, { id: makeId('unit'), productId, unitName: clean, baseUnits: factor }];
        const prod = prev.products.find((p) => p.id === productId);
        return {
          ...prev,
          productUnits: nextUnits,
          activity: appendLog(prev, 'UNIT_SAVED', 'Units', `${prod?.name ?? 'Product'}: 1 ${clean} = ${factor} base`),
        };
      });
    },
    [role]
  );

  const deleteProductUnit = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      productUnits: prev.productUnits.filter((u) => u.id !== id),
    }));
  }, []);

  // Purchases (atomic stock increase)
  const recordPurchase = useCallback(
    (input: {
      supplierId: string;
      purchaseDate: string;
      notes: string;
      lines: { productId: string; quantity: number; unitCost: number }[];
    }): { purchase?: RwPurchase; error?: string } => {
      const validLines = input.lines.filter((l) => l.productId && l.quantity > 0 && l.unitCost >= 0);
      if (validLines.length === 0) return { error: 'Add at least one valid purchase line.' };

      const now = new Date().toISOString();
      const ref = makeReference('PUR');
      const supplier = state.suppliers.find((s) => s.id === input.supplierId);
      const items = validLines.map((l) => {
        const p = state.products.find((x) => x.id === l.productId);
        const qty = Math.round(l.quantity);
        return {
          id: makeId('pi'),
          productId: l.productId,
          productName: p?.name ?? 'Unknown',
          sku: p?.sku ?? '',
          quantity: qty,
          unitCost: Number(l.unitCost),
          lineTotal: qty * Number(l.unitCost),
        };
      });
      const total = items.reduce((s, i) => s + i.lineTotal, 0);
      const purchase: RwPurchase = {
        id: makeId('pur'),
        reference: ref,
        supplierId: input.supplierId,
        supplierName: supplier?.name ?? 'Direct Mill Purchase',
        purchaseDate: input.purchaseDate || todayISO(),
        total,
        notes: input.notes.trim(),
        createdAt: now,
        items,
      };

      setState((prev) => {
        const qtyAdd = new Map<string, { qty: number; cost: number }>();
        for (const item of items) {
          const prevAdd = qtyAdd.get(item.productId) ?? { qty: 0, cost: item.unitCost };
          qtyAdd.set(item.productId, { qty: prevAdd.qty + item.quantity, cost: item.unitCost });
        }
        const nextProducts = prev.products.map((p) => {
          const add = qtyAdd.get(p.id);
          if (!add) return p;
          return {
            ...p,
            quantity: p.quantity + add.qty,
            purchasePrice: add.cost > 0 ? add.cost : p.purchasePrice,
            lastMovementAt: now,
            updatedAt: now,
          };
        });
        const newMovements = items.map((item) => {
          const updated = nextProducts.find((p) => p.id === item.productId);
          return {
            id: makeId('mv'),
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            type: 'purchase' as const,
            quantityChange: item.quantity,
            quantityAfter: updated?.quantity ?? item.quantity,
            reference: ref,
            reason: `Purchase from ${purchase.supplierName}`,
            createdAt: now,
          };
        });
        return {
          ...prev,
          products: nextProducts,
          purchases: [purchase, ...prev.purchases],
          movements: [...newMovements, ...prev.movements],
          activity: appendLog(prev, 'PURCHASE_RECORDED', 'Purchases', `${ref} · ${items.length} line(s) · ${purchase.supplierName}`),
        };
      });
      return { purchase };
    },
    [role, state.products, state.suppliers]
  );

  // Batch import from document/spreadsheet review (creates new SKUs at 0 stock first, then posts purchase)
  const commitReviewedImport = useCallback(
    (input: {
      supplierId: string;
      lines: {
        productId: string;
        description: string;
        sku: string;
        barcode: string;
        categoryId: string;
        quantity: number;
        unitPrice: number;
        sellingPrice: number;
      }[];
    }): { error?: string; createdCount?: number; ref?: string } => {
      if (input.lines.length === 0) return { error: 'No invoice lines selected.' };
      for (const line of input.lines) {
        if (!line.productId && (!line.sellingPrice || line.sellingPrice <= 0)) {
          return { error: `Selling price is required for new catalogue item "${line.description}".` };
        }
      }
      const now = new Date().toISOString();
      const ref = makeReference('PUR');
      let createdCount = 0;

      setState((prev) => {
        const nextProducts = [...prev.products];
        const purchaseItems = [];
        const newMovements = [];

        for (const line of input.lines) {
          let targetIdx = nextProducts.findIndex((p) => p.id === line.productId);
          if (targetIdx < 0) {
            const newProd: RwProduct = {
              id: makeId('rw-p'),
              name: line.description.trim(),
              sku: line.sku.trim() || `RZR-IMP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
              barcode: line.barcode.trim(),
              description: 'Created from reviewed supplier invoice import.',
              categoryId: line.categoryId || prev.categories[0]?.id || '',
              supplierId: input.supplierId || prev.suppliers[0]?.id || '',
              purchasePrice: line.unitPrice,
              sellingPrice: line.sellingPrice,
              quantity: 0,
              minStock: prev.settings.defaultMinStock,
              gstRate: 5,
              baseUnit: 'piece',
              lastMovementAt: null,
              createdAt: now,
              updatedAt: now,
            };
            nextProducts.unshift(newProd);
            targetIdx = 0;
            createdCount += 1;
          }

          const prod = nextProducts[targetIdx];
          const qty = Math.max(1, Math.round(line.quantity));
          const updatedQty = prod.quantity + qty;
          nextProducts[targetIdx] = {
            ...prod,
            quantity: updatedQty,
            purchasePrice: line.unitPrice > 0 ? line.unitPrice : prod.purchasePrice,
            lastMovementAt: now,
            updatedAt: now,
          };

          purchaseItems.push({
            id: makeId('pi'),
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            quantity: qty,
            unitCost: line.unitPrice,
            lineTotal: qty * line.unitPrice,
          });
          newMovements.push({
            id: makeId('mv'),
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            type: 'purchase' as const,
            quantityChange: qty,
            quantityAfter: updatedQty,
            reference: ref,
            reason: 'Reviewed invoice import',
            createdAt: now,
          });
        }

        const sup = prev.suppliers.find((s) => s.id === input.supplierId);
        const purchase: RwPurchase = {
          id: makeId('pur'),
          reference: ref,
          supplierId: input.supplierId,
          supplierName: sup?.name ?? 'Imported Supplier Invoice',
          purchaseDate: todayISO(),
          total: purchaseItems.reduce((s, i) => s + i.lineTotal, 0),
          notes: `Imported ${purchaseItems.length} reviewed line(s)${createdCount > 0 ? ` (${createdCount} new SKU)` : ''}`,
          createdAt: now,
          items: purchaseItems,
        };

        return {
          ...prev,
          products: nextProducts,
          purchases: [purchase, ...prev.purchases],
          movements: [...newMovements, ...prev.movements],
          activity: appendLog(
            prev,
            'INVOICE_IMPORTED',
            'Intake',
            `${ref} · posted ${purchaseItems.length} line(s), created ${createdCount} new product(s)`
          ),
        };
      });

      return { createdCount, ref };
    },
    [role]
  );

  // POS Sale with alternate unit factor & role-capped discount
  const recordSale = useCallback(
    (input: {
      lines: { productId: string; unitName: string; factor: number; displayQuantity: number }[];
      customerName: string;
      customerPhone: string;
      discountMode: 'percent' | 'fixed';
      discountValue: number;
      notes?: string;
    }): { sale?: RwSale; error?: string } => {
      if (input.lines.length === 0) return { error: 'Add at least one item to the bill.' };
      const limitPct = RW_ROLE_DISCOUNT_LIMIT_PERCENT[role];

      let subtotal = 0;
      let costTotal = 0;
      const resolvedItems: RwSaleItem[] = [];

      for (const line of input.lines) {
        const prod = state.products.find((p) => p.id === line.productId);
        if (!prod) return { error: 'One of the bill items no longer exists.' };
        const baseQty = Math.round(line.displayQuantity * line.factor);
        if (baseQty <= 0) return { error: `Invalid quantity for ${prod.name}.` };
        if (baseQty > prod.quantity) {
          return { error: `Only ${prod.quantity} ${prod.baseUnit} of ${prod.name} available in stock.` };
        }
        const lineSub = prod.sellingPrice * baseQty;
        const lineCost = prod.purchasePrice * baseQty;
        subtotal += lineSub;
        costTotal += lineCost;
        resolvedItems.push({
          id: makeId('si'),
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          quantity: baseQty,
          unitName: line.unitName,
          displayQuantity: line.displayQuantity,
          unitPrice: prod.sellingPrice,
          unitCost: prod.purchasePrice,
          gstRate: prod.gstRate,
          gstAmount: 0, // computed proportionally after bill discount below
          lineTotal: lineSub,
        });
      }

      const rawDiscount =
        input.discountMode === 'percent'
          ? (subtotal * Math.max(0, input.discountValue)) / 100
          : Math.max(0, input.discountValue);
      const maxAllowedDiscount = (subtotal * limitPct) / 100;
      if (rawDiscount > maxAllowedDiscount + 0.01) {
        return {
          error: `Discount exceeds your ${limitPct}% role cap (${Math.round(maxAllowedDiscount)} max).`,
        };
      }
      const discountAmount = Math.min(subtotal, Math.round(rawDiscount * 100) / 100);
      const discountRatio = subtotal > 0 ? discountAmount / subtotal : 0;

      let gstTotal = 0;
      for (const item of resolvedItems) {
        const taxable = item.lineTotal * (1 - discountRatio);
        const gstAmt = Math.round(taxable * (item.gstRate / 100) * 100) / 100;
        item.gstAmount = gstAmt;
        gstTotal += gstAmt;
      }
      gstTotal = Math.round(gstTotal * 100) / 100;
      const total = Math.round((subtotal - discountAmount + gstTotal) * 100) / 100;
      const now = new Date().toISOString();
      const ref = makeReference('SAL');

      const sale: RwSale = {
        id: makeId('sal'),
        reference: ref,
        saleDate: todayISO(),
        subtotal,
        discountAmount,
        gstTotal,
        total,
        costTotal,
        customerName: input.customerName.trim() || 'Walk-in Customer',
        customerPhone: input.customerPhone.trim(),
        billedByRole: role,
        notes: input.notes?.trim() ?? 'POS Bill',
        createdAt: now,
        items: resolvedItems,
      };

      setState((prev) => {
        const deductMap = new Map<string, number>();
        for (const item of resolvedItems) {
          deductMap.set(item.productId, (deductMap.get(item.productId) ?? 0) + item.quantity);
        }
        const nextProducts = prev.products.map((p) => {
          const d = deductMap.get(p.id);
          if (!d) return p;
          return { ...p, quantity: Math.max(0, p.quantity - d), lastMovementAt: now, updatedAt: now };
        });
        const newMovements = resolvedItems.map((item) => {
          const updated = nextProducts.find((p) => p.id === item.productId);
          return {
            id: makeId('mv'),
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            type: 'sale' as const,
            quantityChange: -item.quantity,
            quantityAfter: updated?.quantity ?? 0,
            reference: ref,
            reason: `POS bill to ${sale.customerName}`,
            createdAt: now,
          };
        });
        return {
          ...prev,
          products: nextProducts,
          sales: [sale, ...prev.sales],
          movements: [...newMovements, ...prev.movements],
          activity: appendLog(
            prev,
            'SALE_COMPLETED',
            'POS',
            `${ref} · ${resolvedItems.length} line(s) · ${sale.customerName}${discountAmount > 0 ? ` · disc ${discountAmount}` : ''}`
          ),
        };
      });

      return { sale };
    },
    [role, state.products]
  );

  // Returns (customer returns add stock, supplier returns subtract stock)
  const recordReturn = useCallback(
    (input: {
      returnType: 'customer' | 'supplier';
      productId: string;
      quantity: number;
      counterparty: string;
      reason: string;
    }): { error?: string } => {
      const prod = state.products.find((p) => p.id === input.productId);
      if (!prod) return { error: 'Select a valid product.' };
      const qty = Math.round(input.quantity);
      if (qty <= 0) return { error: 'Quantity must be above zero.' };
      if (input.returnType === 'supplier' && qty > prod.quantity) {
        return { error: `Cannot return ${qty} ${prod.baseUnit} — only ${prod.quantity} on hand.` };
      }

      const delta = input.returnType === 'customer' ? qty : -qty;
      const unitAmount = input.returnType === 'customer' ? prod.sellingPrice : prod.purchasePrice;
      const ref = makeReference('RET');
      const now = new Date().toISOString();

      setState((prev) => {
        const nextQty = Math.max(0, prod.quantity + delta);
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === prod.id ? { ...p, quantity: nextQty, lastMovementAt: now, updatedAt: now } : p
          ),
          returns: [
            {
              id: makeId('ret'),
              reference: ref,
              returnType: input.returnType,
              productId: prod.id,
              productName: prod.name,
              sku: prod.sku,
              quantity: qty,
              unitAmount,
              total: qty * unitAmount,
              counterparty: input.counterparty.trim() || (input.returnType === 'customer' ? 'Customer' : 'Supplier'),
              reason: input.reason.trim() || 'Return recorded',
              createdAt: now,
            },
            ...prev.returns,
          ],
          movements: [
            {
              id: makeId('mv'),
              productId: prod.id,
              productName: prod.name,
              sku: prod.sku,
              type: input.returnType === 'customer' ? 'return_in' : 'return_out',
              quantityChange: delta,
              quantityAfter: nextQty,
              reference: ref,
              reason: `${input.returnType === 'customer' ? 'Customer return' : 'Supplier return'}: ${input.reason.trim()}`,
              createdAt: now,
            },
            ...prev.movements,
          ],
          activity: appendLog(prev, 'RETURN_RECORDED', 'Returns', `${ref} · ${input.returnType} · ${prod.name} (${delta > 0 ? '+' : ''}${delta})`),
        };
      });
      return {};
    },
    [role, state.products]
  );

  // Physical stock reconciliation
  const applyStockCount = useCallback(
    (counts: Record<string, number>): number => {
      const now = new Date().toISOString();
      const ref = makeReference('CNT');
      let changed = 0;

      setState((prev) => {
        const newMovements: RwStockMovement[] = [];
        const nextProducts = prev.products.map((p) => {
          const counted = counts[p.id];
          if (counted === undefined || !Number.isFinite(counted)) return p;
          const safeCount = Math.max(0, Math.round(counted));
          const diff = safeCount - p.quantity;
          if (diff === 0) return p;
          changed += 1;
          newMovements.push({
            id: makeId('mv'),
            productId: p.id,
            productName: p.name,
            sku: p.sku,
            type: 'reconciliation' as const,
            quantityChange: diff,
            quantityAfter: safeCount,
            reference: ref,
            reason: `Physical stock count (${p.quantity} → ${safeCount})`,
            createdAt: now,
          });
          return { ...p, quantity: safeCount, lastMovementAt: now, updatedAt: now };
        });
        if (changed === 0) return prev;
        return {
          ...prev,
          products: nextProducts,
          movements: [...newMovements, ...prev.movements],
          stockCounts: [
            {
              id: makeId('cnt'),
              reference: ref,
              appliedAt: now,
              discrepanciesCount: changed,
              summary: `Reconciled ${changed} SKU(s) against physical shelf count`,
            },
            ...prev.stockCounts,
          ],
          activity: appendLog(prev, 'STOCK_COUNT_APPLIED', 'Reconciliation', `${ref} · adjusted ${changed} SKU(s)`),
        };
      });
      return changed;
    },
    [role]
  );

  // Expenses
  const addExpense = useCallback(
    (input: Omit<RwExpense, 'id' | 'createdAt'>) => {
      const now = new Date().toISOString();
      const next: RwExpense = {
        ...input,
        id: makeId('ex'),
        amount: Math.max(0, Number(input.amount) || 0),
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        expenses: [next, ...prev.expenses],
        activity: appendLog(prev, 'EXPENSE_ADDED', 'Expenses', `${next.title} · ${next.amount}`),
      }));
    },
    [role]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
    },
    []
  );

  // Base currency conversion (scales all monetary amounts by supplied rate)
  const convertCurrency = useCallback(
    (target: RwCurrency, rate: number) => {
      if (!Number.isFinite(rate) || rate <= 0) return;
      const r = (v: number) => Math.round(v * rate * 100) / 100;
      const now = new Date().toISOString();

      setState((prev) => {
        const from = prev.settings.currency;
        if (from === target) return prev;
        return {
          ...prev,
          settings: { ...prev.settings, currency: target },
          products: prev.products.map((p) => ({
            ...p,
            purchasePrice: r(p.purchasePrice),
            sellingPrice: r(p.sellingPrice),
          })),
          purchases: prev.purchases.map((pu) => ({
            ...pu,
            total: r(pu.total),
            items: pu.items.map((i) => ({ ...i, unitCost: r(i.unitCost), lineTotal: r(i.lineTotal) })),
          })),
          sales: prev.sales.map((s) => ({
            ...s,
            subtotal: r(s.subtotal),
            discountAmount: r(s.discountAmount),
            gstTotal: r(s.gstTotal),
            total: r(s.total),
            costTotal: r(s.costTotal),
            items: s.items.map((i) => ({
              ...i,
              unitPrice: r(i.unitPrice),
              unitCost: r(i.unitCost),
              gstAmount: r(i.gstAmount),
              lineTotal: r(i.lineTotal),
            })),
          })),
          returns: prev.returns.map((ret) => ({
            ...ret,
            unitAmount: r(ret.unitAmount),
            total: r(ret.total),
          })),
          expenses: prev.expenses.map((ex) => ({ ...ex, amount: r(ex.amount) })),
          currencyLogs: [
            { id: makeId('cur'), fromCurrency: from, toCurrency: target, rate, convertedAt: now },
            ...prev.currencyLogs,
          ],
          activity: appendLog(prev, 'CURRENCY_CONVERTED', 'Settings', `${from} → ${target} @ ${rate.toFixed(4)}`),
        };
      });
    },
    [role]
  );

  // Sync missing ROZZOR storefront products into ROZZORWise without duplicating SKUs
  const syncStorefrontProducts = useCallback(
    (
      storeProducts: {
        name: string;
        sku: string;
        description: string;
        categorySlug: string;
        basePriceInr: number;
        stockQuantity: number;
        lowStockThreshold: number;
        unitLabel: string;
      }[]
    ): number => {
      let added = 0;
      const now = new Date().toISOString();
      setState((prev) => {
        const existingSkus = new Set(prev.products.map((p) => p.sku.trim().toLowerCase()));
        const additions: RwProduct[] = [];
        const newMovements = [];
        const catMap: Record<string, string> = {
          'mens-clothing-fabrics': 'cat-mens-fabrics',
          'cotton-fabrics': 'cat-cotton-fabrics',
          'readymade-garments': 'cat-readymade',
          'dress-materials': 'cat-dress-materials',
        };
        for (const sp of storeProducts) {
          if (existingSkus.has(sp.sku.trim().toLowerCase())) continue;
          const id = makeId('rw-sf');
          const costEstimate = Math.round(sp.basePriceInr * 0.58);
          additions.push({
            id,
            name: sp.name,
            sku: sp.sku,
            barcode: sp.sku.replace(/[^0-9A-Za-z-]/g, '').toUpperCase(),
            description: sp.description,
            categoryId: catMap[sp.categorySlug] ?? prev.categories[0]?.id ?? '',
            supplierId: prev.suppliers[0]?.id ?? '',
            purchasePrice: costEstimate,
            sellingPrice: sp.basePriceInr,
            quantity: sp.stockQuantity,
            minStock: sp.lowStockThreshold || prev.settings.defaultMinStock,
            gstRate: 5,
            baseUnit: sp.unitLabel.toLowerCase().includes('meter') ? 'meter' : 'piece',
            lastMovementAt: now,
            createdAt: now,
            updatedAt: now,
          });
          newMovements.push({
            id: makeId('mv'),
            productId: id,
            productName: sp.name,
            sku: sp.sku,
            type: 'initial' as const,
            quantityChange: sp.stockQuantity,
            quantityAfter: sp.stockQuantity,
            reference: 'STORE-SYNC',
            reason: 'Imported from ROZZOR storefront catalogue',
            createdAt: now,
          });
          added += 1;
        }
        if (added === 0) return prev;
        return {
          ...prev,
          products: [...additions, ...prev.products],
          movements: [...newMovements, ...prev.movements],
          activity: appendLog(prev, 'STOREFRONT_SYNCED', 'Products', `Imported ${added} storefront SKU(s)`),
        };
      });
      return added;
    },
    [role]
  );

  // SHA-256 verified backup & restore
  const createBackupEnvelope = useCallback(async (): Promise<BackupEnvelope> => {
    const serialized = JSON.stringify(state);
    const checksumSha256 = await sha256Hex(serialized);
    return {
      app: 'ROZZORWise',
      version: 1,
      exportedAt: new Date().toISOString(),
      checksumSha256,
      payload: state,
    };
  }, [state]);

  const restoreFromEnvelope = useCallback(
    async (env: BackupEnvelope): Promise<{ ok: boolean; error?: string }> => {
      if (!env || env.app !== 'ROZZORWise' || !env.payload || !Array.isArray(env.payload.products)) {
        return { ok: false, error: 'File is not a valid ROZZORWise backup.' };
      }
      const computed = await sha256Hex(JSON.stringify(env.payload));
      if (computed !== env.checksumSha256) {
        return { ok: false, error: 'SHA-256 checksum mismatch. Backup may be modified or corrupted.' };
      }
      setState(env.payload);
      return { ok: true };
    },
    []
  );

  const resetToStarter = useCallback(() => {
    setState(createSeedState());
  }, []);

  return {
    state,
    role,
    setRole,
    updateSettings,
    saveCategory,
    deleteCategory,
    saveSupplier,
    deleteSupplier,
    saveProduct,
    deleteProduct,
    adjustStock,
    addCustomer,
    saveProductUnit,
    deleteProductUnit,
    recordPurchase,
    commitReviewedImport,
    recordSale,
    recordReturn,
    applyStockCount,
    addExpense,
    deleteExpense,
    convertCurrency,
    syncStorefrontProducts,
    createBackupEnvelope,
    restoreFromEnvelope,
    resetToStarter,
  };
}

export type RozzorWiseApi = ReturnType<typeof useRozzorWise>;
