import { useState } from 'react';
import {
  ClipboardList,
  Home,
  KeyRound,
  LogOut,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import {
  EmailLog,
  Employee,
  KoperasiStoreState,
  Order,
} from '../../types/koperasi';
import {
  calculateMonthlyQuota,
  getPeriodEffectiveStatus,
  selectPrimaryPeriod,
} from '../../lib/koperasiEngine';
import { EmployeeHome } from './EmployeeHome';
import { EmployeeCatalog } from './EmployeeCatalog';
import { EmployeeCheckout } from './EmployeeCheckout';
import { EmployeeHistory } from './EmployeeHistory';

type EmployeeTab = 'beranda' | 'katalog' | 'checkout' | 'riwayat';

interface EmployeePortalProps {
  currentUser: Omit<Employee, 'password'>;
  authToken: string;
  store: Omit<KoperasiStoreState, 'employees'> & {
    employees: Omit<Employee, 'password'>[];
  };
  onRefreshStore: () => Promise<void>;
  onOpenChangePassword: () => void;
  onLogout: () => void;
  onOpenInvoice: (order: Order) => void;
  onOpenEmailPreview: (order: Order, emailLog?: EmailLog) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function EmployeePortal({
  currentUser,
  authToken,
  store,
  onRefreshStore,
  onOpenChangePassword,
  onLogout,
  onOpenInvoice,
  onOpenEmailPreview,
  onNotify,
}: EmployeePortalProps) {
  const [activeTab, setActiveTab] = useState<EmployeeTab>('beranda');
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);

  // Periode utama (prioritaskan yang sedang dibuka sesuai tanggal open-close, lalu yang akan datang)
  const activePeriod = selectPrimaryPeriod(store.periods);
  const periodScheduleState = activePeriod
    ? getPeriodEffectiveStatus(activePeriod)
    : 'Sudah Tutup';

  const targetMonth = activePeriod?.bulanPemotongan || '2026-11';
  const quotaSummary = calculateMonthlyQuota(
    currentUser.id,
    store.orders,
    targetMonth
  );

  const myOrders = store.orders
    .filter((o) => o.employeeId === currentUser.id)
    .sort((a, b) => new Date(b.dibuatPada).getTime() - new Date(a.dibuatPada).getTime());

  const hasSelectedPackage = Boolean(
    selectedPackageId && store.packages.some((p) => p.id === selectedPackageId && p.aktif)
  );

  function handleSelectPackage(packageId: string | null) {
    setSelectedPackageId(packageId);
  }

  async function handleOrderCreated() {
    setSelectedPackageId(null);
    await onRefreshStore();
    onNotify(
      currentUser.email.trim()
        ? 'Pesanan berhasil dibuat dan invoice dikirim ke email Anda.'
        : 'Pesanan berhasil dibuat. Anda dapat mengunduh bukti invoice PDF di riwayat pesanan.',
      'success'
    );
  }

  async function handleCancelOrder(orderId: string) {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status: 'Dibatalkan' }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Gagal membatalkan pesanan.', 'error');
      return;
    }
    await onRefreshStore();
    onNotify('Pesanan dibatalkan. Kuota 1 paket bulan ini telah dikembalikan.', 'success');
  }

  const navItems: { id: EmployeeTab; label: string; icon: typeof Home; badge?: number }[] = [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'katalog', label: 'Katalog', icon: ShoppingBag },
    {
      id: 'checkout',
      label: 'Checkout',
      icon: ShoppingCart,
      badge: hasSelectedPackage && !quotaSummary.sudahOrder ? 1 : 0,
    },
    { id: 'riwayat', label: 'Riwayat', icon: ClipboardList },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col">
      {/* Top Bar: 3 zones on desktop, compact 52px sticky bar on mobile */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8E5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[52px] md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('beranda')}
            className="text-base sm:text-lg font-bold tracking-tight text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            UCIL (Usaha Kecil)
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer relative ${
                    isActive
                      ? 'text-emerald-800 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>
                    {item.label}
                    {item.badge && item.badge > 0 ? ` (${item.badge})` : ''}
                  </span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-700 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: User Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap mr-1">
              {currentUser.nama}
            </span>
            <button
              type="button"
              onClick={onOpenChangePassword}
              title="Ganti Kata Sandi Pribadi"
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
              <span className="hidden sm:inline">Ganti Sandi</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-12">
        {activeTab === 'beranda' && (
          <EmployeeHome
            employeeName={currentUser.nama}
            activePeriod={activePeriod}
            periodScheduleState={periodScheduleState}
            quotaSummary={quotaSummary}
            myOrders={myOrders}
            onGoCatalog={() => setActiveTab('katalog')}
            onGoHistory={() => setActiveTab('riwayat')}
            onOpenInvoice={onOpenInvoice}
          />
        )}

        {activeTab === 'katalog' && (
          <EmployeeCatalog
            packages={store.packages}
            items={store.items}
            activePeriod={activePeriod}
            periodScheduleState={periodScheduleState}
            quotaSummary={quotaSummary}
            selectedPackageId={selectedPackageId}
            onSelectPackage={handleSelectPackage}
            onGoCheckout={() => setActiveTab('checkout')}
            onOpenInvoice={onOpenInvoice}
          />
        )}

        {activeTab === 'checkout' && (
          <EmployeeCheckout
            authToken={authToken}
            employeeEmail={currentUser.email}
            packages={store.packages}
            items={store.items}
            activePeriod={activePeriod}
            periodScheduleState={periodScheduleState}
            quotaSummary={quotaSummary}
            selectedPackageId={selectedPackageId}
            onClearSelection={() => setSelectedPackageId(null)}
            onOrderCreated={handleOrderCreated}
            onOpenInvoice={onOpenInvoice}
            onOpenEmailPreview={onOpenEmailPreview}
            onBackToCatalog={() => setActiveTab('katalog')}
            onBackToHome={() => setActiveTab('beranda')}
          />
        )}

        {activeTab === 'riwayat' && (
          <EmployeeHistory
            orders={myOrders}
            periods={store.periods}
            onOpenInvoice={onOpenInvoice}
            onCancelOrder={handleCancelOrder}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (< 768px) — compact 64px height */}
      <nav
        aria-label="Navigasi Karyawan"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8E5] h-16 grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center relative cursor-pointer ${
                isActive ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium mt-1 tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
