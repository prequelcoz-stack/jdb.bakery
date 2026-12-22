import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { subscribeOrderStatus, subscribeStoreSettings } from '../services/orderService';
import {
  CartItem,
  DEFAULT_UNAVAILABLE_MESSAGE,
  OrderStatusSnapshot,
  parseNumericPrice,
  StoreSettings,
} from '../types/order';

const ACTIVE_ORDER_KEY = 'jdb_active_order_ref_v1';

interface ActiveOrderSummary {
  orderId: string;
  orderCode: string;
  itemsSummary: string;
  estimatedTotal: string;
}

interface OrderCartContextValue {
  items: CartItem[];
  totalItems: number;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addToCart: (item: {
    id: string;
    title: string;
    priceLabel: string;
    imageUrl: string | null;
  }) => void;
  updateQuantity: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  storeSettings: StoreSettings;
  activeOrder: ActiveOrderSummary | null;
  activeOrderStatus: OrderStatusSnapshot | null;
  setActiveOrder: (order: ActiveOrderSummary | null) => void;
  toastText: string | null;
}

const OrderCartContext = createContext<OrderCartContextValue | null>(null);

function readStoredActiveOrder(): ActiveOrderSummary | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveOrderSummary>;
    if (typeof parsed.orderId === 'string' && typeof parsed.orderCode === 'string') {
      return {
        orderId: parsed.orderId,
        orderCode: parsed.orderCode,
        itemsSummary: typeof parsed.itemsSummary === 'string' ? parsed.itemsSummary : '',
        estimatedTotal: typeof parsed.estimatedTotal === 'string' ? parsed.estimatedTotal : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function OrderCartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>({
    isDelivering: true,
    unavailableMessage: DEFAULT_UNAVAILABLE_MESSAGE,
    updatedAtMs: 0,
  });
  const [activeOrder, setActiveOrderState] = useState<ActiveOrderSummary | null>(() =>
    readStoredActiveOrder(),
  );
  const [activeOrderStatus, setActiveOrderStatus] = useState<OrderStatusSnapshot | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    window.setTimeout(() => {
      setToastText((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  useEffect(() => {
    const unsub = subscribeStoreSettings(
      (settings) => setStoreSettings(settings),
      () => {
        // Error details logged in handleFirestoreError
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!activeOrder?.orderId) {
      setActiveOrderStatus(null);
      return;
    }
    const unsub = subscribeOrderStatus(
      activeOrder.orderId,
      (snap) => setActiveOrderStatus(snap),
      () => {
        // Ignore transient status lookup errors
      },
    );
    return unsub;
  }, [activeOrder?.orderId]);

  const setActiveOrder = useCallback((order: ActiveOrderSummary | null) => {
    setActiveOrderState(order);
    try {
      if (order) {
        // Store ONLY non-PII random order reference ID and item summary
        window.localStorage.setItem(ACTIVE_ORDER_KEY, JSON.stringify(order));
      } else {
        window.localStorage.removeItem(ACTIVE_ORDER_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const addToCart = useCallback(
    (item: { id: string; title: string; priceLabel: string; imageUrl: string | null }) => {
      if (!storeSettings.isDelivering) {
        showToast('Delivery is temporarily paused.');
        return;
      }
      setItems((prev) => {
        const existing = prev.find((i) => i.id === item.id);
        if (existing) {
          return prev.map((i) =>
            i.id === item.id ? { ...i, quantity: Math.min(25, i.quantity + 1) } : i,
          );
        }
        return [
          ...prev,
          {
            id: item.id,
            title: item.title,
            priceLabel: item.priceLabel,
            unitPriceNumber: parseNumericPrice(item.priceLabel),
            imageUrl: item.imageUrl,
            quantity: 1,
          },
        ];
      });
      showToast(`Added ${item.title} to your order.`);
    },
    [showToast, storeSettings.isDelivering],
  );

  const updateQuantity = useCallback((id: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: Math.min(25, i.quantity + delta) } : i))
        .filter((i) => i.quantity > 0),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <OrderCartContext.Provider
      value={{
        items,
        totalItems,
        isOpen,
        setIsOpen,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        storeSettings,
        activeOrder,
        activeOrderStatus,
        setActiveOrder,
        toastText,
      }}
    >
      {children}
    </OrderCartContext.Provider>
  );
}

export function useOrderCart() {
  const ctx = useContext(OrderCartContext);
  if (!ctx) {
    throw new Error('useOrderCart must be used within OrderCartProvider');
  }
  return ctx;
}
