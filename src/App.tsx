import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BellRing } from 'lucide-react';
import { CustomizationProvider } from './context/CustomizationContext';
import { OrderCartProvider, useOrderCart } from './context/OrderCartContext';
import { AdminPortalModal } from './components/AdminPortalModal';
import { ContactSection } from './components/ContactSection';
import { CustomCakeSection } from './components/CustomCakeSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { InstagramSection } from './components/InstagramSection';
import { LoadingScreen } from './components/LoadingScreen';
import { MenuSection } from './components/MenuSection';
import { Navbar } from './components/Navbar';
import { FloatingOrderButton, OrderCheckoutModal } from './components/OrderCheckoutModal';
import { OwnerSection } from './components/OwnerSection';
import { auth } from './lib/firebase';
import {
  resumeAlertAudioIfSuspended,
  startOrderAlertLoop,
  stopOrderAlertLoop,
} from './lib/alertSound';
import {
  getNotificationPermission,
  showNewOrderNotification,
  syncExistingPushSubscription,
  type AdminNotificationPermission,
} from './lib/adminNotifications';
import { subscribeAdminOrders } from './services/orderService';
import { subscribePublicProducts } from './services/productService';
import { type StoreOrder } from './types/order';
import { ADMIN_EMAIL, type StoreProduct } from './types/product';

function BakeryAppShell() {
  const { storeSettings } = useOrderCart();
  const [adminOpen, setAdminOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('admin') === '1';
  });
  const [adminInitialTab, setAdminInitialTab] = useState<'products' | 'orders' | 'delivery' | 'sitePhotos'>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('admin') === '1') {
      return 'orders';
    }
    return 'products';
  });
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [fbAuthReady, setFbAuthReady] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState<AdminNotificationPermission>(() =>
    getNotificationPermission(),
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('jdb_admin_notifications_enabled') !== 'false';
  });
  const [incomingAlertOrder, setIncomingAlertOrder] = useState<StoreOrder | null>(null);

  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const notificationsEnabledRef = useRef(notificationsEnabled);
  notificationsEnabledRef.current = notificationsEnabled;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        'jdb_admin_notifications_enabled',
        notificationsEnabled ? 'true' : 'false',
      );
    }
  }, [notificationsEnabled]);

  useEffect(() => {
    const syncPermission = () => {
      setNotificationPermission(getNotificationPermission());
    };
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);
    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
    };
  }, []);

  // Open straight to the Orders tab when the owner taps a background notification
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type === 'JDB_OPEN_ADMIN_ORDERS') {
        setAdminInitialTab('orders');
        setAdminOpen(true);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setFbAuthReady(true);
    });
    return unsub;
  }, []);

  const isVerifiedAdminUser =
    Boolean(fbUser) &&
    fbUser?.emailVerified === true &&
    fbUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  // Keep this phone's background push subscription synced with the server on admin session load
  useEffect(() => {
    if (!fbAuthReady || !isVerifiedAdminUser) return;
    void syncExistingPushSubscription();
  }, [fbAuthReady, isVerifiedAdminUser]);

  useEffect(() => {
    const unsubscribe = subscribePublicProducts(
      (items) => setProducts(items),
      () => {
        // Error details logged in handleFirestoreError
      },
    );
    return unsubscribe;
  }, []);

  // Live incoming order monitor for verified admin
  useEffect(() => {
    if (!fbAuthReady || !isVerifiedAdminUser) {
      setOrders([]);
      setIncomingAlertOrder(null);
      knownOrderIdsRef.current = null;
      return;
    }

    const unsubscribe = subscribeAdminOrders(
      (nextOrders) => {
        setOrders(nextOrders);

        const currentIds = new Set(nextOrders.map((o) => o.id));
        if (knownOrderIdsRef.current === null) {
          knownOrderIdsRef.current = currentIds;
          const existingPending = nextOrders.find((o) => o.status === 'pending');
          if (existingPending) {
            setIncomingAlertOrder(existingPending);
          }
          return;
        }

        const brandNewPending = nextOrders.find(
          (o) => o.status === 'pending' && !knownOrderIdsRef.current?.has(o.id),
        );
        knownOrderIdsRef.current = currentIds;

        if (brandNewPending) {
          setIncomingAlertOrder(brandNewPending);
          if (notificationsEnabledRef.current && getNotificationPermission() === 'granted') {
            void showNewOrderNotification(brandNewPending, () => {
              setAdminInitialTab('orders');
              setAdminOpen(true);
            });
          }
        } else {
          setIncomingAlertOrder((curr) => {
            if (!curr) return null;
            const latest = nextOrders.find((o) => o.id === curr.id);
            return latest && latest.status === 'pending' ? latest : null;
          });
        }
      },
      () => {
        // Error details logged in handleFirestoreError
      },
    );

    return unsubscribe;
  }, [fbAuthReady, isVerifiedAdminUser]);

  const pendingOrderCount = orders.filter((o) => o.status === 'pending').length;

  // Continuously play the alert sound until every pending order is accepted or declined
  useEffect(() => {
    const shouldRing = fbAuthReady && isVerifiedAdminUser && soundEnabled && pendingOrderCount > 0;
    if (!shouldRing) {
      stopOrderAlertLoop();
      return;
    }

    startOrderAlertLoop(1500);

    // If the browser blocked autoplay before any tap/click, unlock and ring on the next gesture
    const handleGestureUnlock = () => {
      void resumeAlertAudioIfSuspended();
    };
    window.addEventListener('pointerdown', handleGestureUnlock, { passive: true });
    window.addEventListener('keydown', handleGestureUnlock, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleGestureUnlock);
      window.removeEventListener('keydown', handleGestureUnlock);
      stopOrderAlertLoop();
    };
  }, [fbAuthReady, isVerifiedAdminUser, soundEnabled, pendingOrderCount]);

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2C1A12]">
      <LoadingScreen />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#2C1A12] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#FAF6F0]"
      >
        Skip to main content
      </a>

      <Navbar
        onOpenAdmin={() => {
          setAdminInitialTab(pendingOrderCount > 0 && isVerifiedAdminUser ? 'orders' : 'products');
          setAdminOpen(true);
        }}
      />

      {/* Instant incoming-order toast when admin is signed in and modal is closed */}
      {incomingAlertOrder && isVerifiedAdminUser && !adminOpen && (
        <div
          role="alert"
          className="fixed right-5 top-20 z-50 w-full max-w-sm rounded-2xl border border-[#C89020] bg-[#2C1A12] p-4 text-[#FAF6F0] shadow-2xl"
        >
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-[#E2AD3B]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-bold">
                {incomingAlertOrder.orderType === 'custom_cake'
                  ? 'New Custom Cake Request!'
                  : 'New Order Received!'}
              </p>
              <p className="mt-0.5 text-xs text-[#EEDFCB]">
                {incomingAlertOrder.customerName} · {incomingAlertOrder.estimatedTotal}
              </p>
              <p className="mt-1 text-xs text-[#D8C5AA] line-clamp-1">
                {incomingAlertOrder.itemsSummary}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIncomingAlertOrder(null);
                    setAdminInitialTab('orders');
                    setAdminOpen(true);
                  }}
                  className="inline-flex min-h-[34px] items-center rounded-lg bg-[#E2AD3B] px-3 py-1.5 text-xs font-semibold text-[#2C1A12] hover:bg-[#EFC25C]"
                >
                  View &amp; Respond
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingAlertOrder(null)}
                  className="inline-flex min-h-[34px] items-center rounded-lg px-2.5 py-1.5 text-xs text-[#EEDFCB] hover:text-[#FFFFFF]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <main id="main-content">
        <HeroSection />
        <OwnerSection />
        <MenuSection products={products} />
        <CustomCakeSection />
        <InstagramSection />
        <ContactSection />
      </main>

      <Footer />
      <FloatingOrderButton />
      <FloatingWhatsApp />
      <OrderCheckoutModal products={products} />

      <AdminPortalModal
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        products={products}
        orders={orders}
        pendingOrderCount={pendingOrderCount}
        storeSettings={storeSettings}
        fbUser={fbUser}
        fbAuthReady={fbAuthReady}
        isVerifiedAdminUser={isVerifiedAdminUser}
        soundEnabled={soundEnabled}
        setSoundEnabled={setSoundEnabled}
        notificationsEnabled={notificationsEnabled}
        setNotificationsEnabled={setNotificationsEnabled}
        notificationPermission={notificationPermission}
        setNotificationPermission={setNotificationPermission}
        initialTab={adminInitialTab}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CustomizationProvider>
        <OrderCartProvider>
          <BakeryAppShell />
        </OrderCartProvider>
      </CustomizationProvider>
    </ErrorBoundary>
  );
}
