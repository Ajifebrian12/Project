import { useEffect, useRef, useState } from 'react';
import {
  CalendarRange,
  ChevronUp,
  ClipboardList,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShoppingBasket,
  Users,
  X,
} from 'lucide-react';
import {
  EmailLog,
  Employee,
  KoperasiStoreState,
  Order,
} from '../../types/koperasi';
import { AdminDashboard } from './AdminDashboard';
import { AdminVendorRecap } from './AdminVendorRecap';
import { AdminPayrollRecap } from './AdminPayrollRecap';
import { AdminOrders } from './AdminOrders';
import { AdminPeriods } from './AdminPeriods';
import { AdminCatalog } from './AdminCatalog';
import { AdminEmployees } from './AdminEmployees';
import { AdminBannerSettings } from './AdminBannerSettings';

type AdminSection =
  | 'dashboard'
  | 'vendor'
  | 'payroll'
  | 'orders'
  | 'periods'
  | 'catalog'
  | 'employees'
  | 'banner';

interface AdminPortalProps {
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

export function AdminPortal({
  currentUser,
  authToken,
  store,
  onRefreshStore,
  onOpenChangePassword,
  onLogout,
  onOpenInvoice,
  onOpenEmailPreview,
  onNotify,
}: AdminPortalProps) {
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileAccountMenuOpen, setMobileAccountMenuOpen] = useState(false);
  const desktopAccountRef = useRef<HTMLDivElement>(null);
  const mobileAccountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(e: MouseEvent) {
      if (
        desktopAccountRef.current &&
        !desktopAccountRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
      if (
        mobileAccountRef.current &&
        !mobileAccountRef.current.contains(e.target as Node)
      ) {
        setMobileAccountMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileAccountMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const userInitial = (currentUser.nama.trim()[0] || 'A').toUpperCase();

  const menuGroups: {
    category: string;
    items: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[];
  }[] = [
    {
      category: 'Ringkasan',
      items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      category: 'Transaksi & Rekap',
      items: [
        { id: 'orders', label: 'Daftar Pesanan', icon: ClipboardList },
        { id: 'vendor', label: 'Rekap Order Vendor', icon: ShoppingBasket },
        { id: 'payroll', label: 'Rekap Potongan Gaji', icon: Receipt },
      ],
    },
    {
      category: 'Data Master',
      items: [
        { id: 'periods', label: 'Kelola Periode', icon: CalendarRange },
        { id: 'catalog', label: 'Paket & Item', icon: Package },
        { id: 'employees', label: 'Data Karyawan', icon: Users },
      ],
    },
    {
      category: 'Pengaturan',
      items: [{ id: 'banner', label: 'Tampilan Login', icon: ImageIcon }],
    },
  ];

  const allMenuItems = menuGroups.flatMap((g) => g.items);
  const activeTitle = allMenuItems.find((m) => m.id === section)?.label || 'Dashboard';

  function selectSection(next: AdminSection) {
    setSection(next);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8E5] z-30">
        <div className="h-16 px-6 border-b border-[#E2E8E5] flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white font-bold flex items-center justify-center text-sm">
            U
          </div>
          <span className="font-bold text-slate-900 tracking-tight whitespace-nowrap">
            Admin UCIL (Usaha Kecil)
          </span>
        </div>

        <nav aria-label="Menu Admin" className="flex-1 px-4 py-4 space-y-5 overflow-y-auto">
          {menuGroups.map((group) => (
            <div key={group.category} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.category}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-emerald-700 text-white font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div ref={desktopAccountRef} className="relative p-2.5 border-t border-[#E2E8E5]">
          {accountMenuOpen && (
            <div
              role="menu"
              aria-label="Menu Akun Admin"
              className="absolute left-2.5 right-2.5 bottom-full mb-2 bg-white rounded-2xl border border-[#E2E8E5] shadow-lg p-1.5 z-40 space-y-0.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountMenuOpen(false);
                  onOpenChangePassword();
                }}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Setting Akun (Ganti Sandi)</span>
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountMenuOpen(false);
                  onLogout();
                }}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Log Out</span>
              </button>
            </div>
          )}

          <button
            type="button"
            aria-expanded={accountMenuOpen}
            aria-haspopup="menu"
            onClick={() => setAccountMenuOpen((prev) => !prev)}
            className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
              accountMenuOpen ? 'bg-slate-100' : 'hover:bg-slate-100/80'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {currentUser.nama}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {currentUser.nik} · Admin
                </div>
              </div>
            </div>
            <ChevronUp
              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                accountMenuOpen ? 'rotate-180 text-emerald-700' : ''
              }`}
            />
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col z-10 shadow-xl">
            <div className="h-14 px-5 border-b border-[#E2E8E5] flex items-center justify-between">
              <span className="font-bold text-emerald-800">Admin UCIL (Usaha Kecil)</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Menu Admin Mobile" className="flex-1 p-4 space-y-5 overflow-y-auto">
              {menuGroups.map((group) => (
                <div key={group.category} className="space-y-1">
                  <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {group.category}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectSection(item.id)}
                        className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-3 ${
                          isActive
                            ? 'bg-emerald-700 text-white font-semibold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div ref={mobileAccountRef} className="relative p-2.5 border-t border-[#E2E8E5]">
              {mobileAccountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Menu Akun Admin Mobile"
                  className="absolute left-2.5 right-2.5 bottom-full mb-2 bg-white rounded-2xl border border-[#E2E8E5] shadow-lg p-1.5 z-40 space-y-0.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileAccountMenuOpen(false);
                      setMobileMenuOpen(false);
                      onOpenChangePassword();
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Setting Akun (Ganti Sandi)</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileAccountMenuOpen(false);
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                aria-expanded={mobileAccountMenuOpen}
                aria-haspopup="menu"
                onClick={() => setMobileAccountMenuOpen((prev) => !prev)}
                className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                  mobileAccountMenuOpen ? 'bg-slate-100' : 'hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
                    {userInitial}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {currentUser.nama}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {currentUser.nik} · Admin
                    </div>
                  </div>
                </div>
                <ChevronUp
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                    mobileAccountMenuOpen ? 'rotate-180 text-emerald-700' : ''
                  }`}
                />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Context Header */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8E5] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="lg:hidden w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-slate-800 truncate">
              {activeTitle}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500">
              {currentUser.nama}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {section === 'dashboard' && (
            <AdminDashboard
              store={store}
              onGoVendorRecap={() => setSection('vendor')}
              onGoEmployees={() => setSection('employees')}
            />
          )}

          {section === 'vendor' && (
            <AdminVendorRecap
              orders={store.orders}
              periods={store.periods}
              onNotify={onNotify}
            />
          )}

          {section === 'payroll' && (
            <AdminPayrollRecap orders={store.orders} periods={store.periods} />
          )}

          {section === 'orders' && (
            <AdminOrders
              orders={store.orders}
              periods={store.periods}
              authToken={authToken}
              onRefreshStore={onRefreshStore}
              onOpenInvoice={onOpenInvoice}
              onOpenEmailPreview={onOpenEmailPreview}
              onNotify={onNotify}
            />
          )}

          {section === 'periods' && (
            <AdminPeriods
              periods={store.periods}
              orders={store.orders}
              authToken={authToken}
              onRefreshStore={onRefreshStore}
              onNotify={onNotify}
            />
          )}

          {section === 'catalog' && (
            <AdminCatalog
              items={store.items}
              packages={store.packages}
              authToken={authToken}
              onRefreshStore={onRefreshStore}
              onNotify={onNotify}
            />
          )}

          {section === 'employees' && (
            <AdminEmployees
              employees={store.employees}
              orders={store.orders}
              periods={store.periods}
              authToken={authToken}
              adminName={`${currentUser.nama} (${currentUser.nik})`}
              onRefreshStore={onRefreshStore}
              onNotify={onNotify}
            />
          )}

          {section === 'banner' && (
            <AdminBannerSettings
              appearance={store.loginAppearance}
              authToken={authToken}
              onRefreshStore={onRefreshStore}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
