import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import {
  EmailLog,
  Employee,
  KoperasiStoreState,
  Order,
} from './types/koperasi';
import { LoginScreen } from './components/LoginScreen';
import { EmployeePortal } from './components/employee/EmployeePortal';
import { AdminPortal } from './components/admin/AdminPortal';
import { InvoiceModal } from './components/InvoiceModal';
import { EmailPreviewModal } from './components/EmailPreviewModal';

type StorePayload = Omit<KoperasiStoreState, 'employees'> & {
  employees: Omit<Employee, 'password'>[];
};

export default function App() {
  const [store, setStore] = useState<StorePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<Omit<Employee, 'password'> | null>(null);

  const [activeInvoiceOrder, setActiveInvoiceOrder] = useState<Order | null>(null);
  const [activeEmailModal, setActiveEmailModal] = useState<{
    order: Order;
    emailLog?: EmailLog;
  } | null>(null);

  const [toast, setToast] = useState<{
    id: number;
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const fetchStore = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Gagal memuat data UCIL (Usaha Kecil).');
      const data = (await res.json()) as StorePayload;
      setStore(data);
      setLoadError(null);
    } catch {
      setLoadError('Tidak dapat terhubung ke server UCIL (Usaha Kecil).');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStore();
  }, [fetchStore]);

  // Keep currentUser synced if store refreshes (e.g. name/email/aktif edited)
  const syncedUser =
    currentUser && store
      ? store.employees.find((e) => e.id === currentUser.id) || currentUser
      : currentUser;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#E2E8E5] p-8 space-y-4">
          <div className="h-6 w-44 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-4 w-64 bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-24 w-full bg-slate-100 rounded-2xl animate-pulse" />
          <div className="h-12 w-full bg-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !store) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E2E8E5] p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Koneksi Terputus</h1>
          <p className="text-sm text-slate-600">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchStore();
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Coba Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Global Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 pointer-events-auto"
        >
          <div
            className={`p-4 rounded-2xl border shadow-lg flex items-start gap-3 ${
              toast.type === 'success'
                ? 'bg-emerald-900 border-emerald-800 text-white'
                : 'bg-rose-900 border-rose-800 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            )}
            <p className="text-sm font-medium flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {!syncedUser ? (
        <LoginScreen
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            notify(`Selamat datang, ${user.nama}.`, 'success');
          }}
        />
      ) : syncedUser.role === 'admin' ? (
        <AdminPortal
          currentUser={syncedUser}
          store={store}
          onRefreshStore={fetchStore}
          onLogout={() => setCurrentUser(null)}
          onOpenInvoice={(order) => setActiveInvoiceOrder(order)}
          onOpenEmailPreview={(order, emailLog) => {
            const latestLog =
              emailLog || store.emailLogs.find((l) => l.orderId === order.id);
            setActiveEmailModal({ order, emailLog: latestLog });
          }}
          onNotify={notify}
        />
      ) : (
        <EmployeePortal
          currentUser={syncedUser}
          store={store}
          onRefreshStore={fetchStore}
          onLogout={() => setCurrentUser(null)}
          onOpenInvoice={(order) => setActiveInvoiceOrder(order)}
          onOpenEmailPreview={(order, emailLog) => {
            const latestLog =
              emailLog || store.emailLogs.find((l) => l.orderId === order.id);
            setActiveEmailModal({ order, emailLog: latestLog });
          }}
          onNotify={notify}
        />
      )}

      {/* Invoice Modal */}
      {activeInvoiceOrder && (
        <InvoiceModal
          order={activeInvoiceOrder}
          onClose={() => setActiveInvoiceOrder(null)}
          onOpenEmailPreview={(order) => {
            const latestLog = store.emailLogs.find((l) => l.orderId === order.id);
            setActiveInvoiceOrder(null);
            setActiveEmailModal({ order, emailLog: latestLog });
          }}
        />
      )}

      {/* Email Preview Modal */}
      {activeEmailModal && (
        <EmailPreviewModal
          order={activeEmailModal.order}
          emailLog={activeEmailModal.emailLog}
          onClose={() => setActiveEmailModal(null)}
        />
      )}
    </>
  );
}
