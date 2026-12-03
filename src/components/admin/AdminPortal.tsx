import { useState } from 'react';
import {
  CalendarRange,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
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

type AdminSection =
  | 'dashboard'
  | 'vendor'
  | 'payroll'
  | 'orders'
  | 'periods'
  | 'catalog'
  | 'employees';

interface AdminPortalProps {
  currentUser: Omit<Employee, 'password'>;
  store: Omit<KoperasiStoreState, 'employees'> & {
    employees: Omit<Employee, 'password'>[];
  };
  onRefreshStore: () => Promise<void>;
  onLogout: () => void;
  onOpenInvoice: (order: Order) => void;
  onOpenEmailPreview: (order: Order, emailLog?: EmailLog) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function AdminPortal({
  currentUser,
  store,
  onRefreshStore,
  onLogout,
  onOpenInvoice,
  onOpenEmailPreview,
  onNotify,
}: AdminPortalProps) {
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const menuItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'vendor', label: 'Rekap Order Vendor', icon: ShoppingBasket },
    { id: 'payroll', label: 'Rekap Potongan Gaji', icon: Receipt },
    { id: 'orders', label: 'Daftar Pesanan', icon: ClipboardList },
    { id: 'periods', label: 'Kelola Periode', icon: CalendarRange },
    { id: 'catalog', label: 'Paket & Item', icon: Package },
    { id: 'employees', label: 'Data Karyawan', icon: Users },
  ];

  const activeTitle = menuItems.find((m) => m.id === section)?.label || 'Dashboard';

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

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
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
        </nav>

        <div className="p-4 border-t border-[#E2E8E5] space-y-3">
          <div className="px-2">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {currentUser.nama}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              NIK {currentUser.nik} · Pengurus
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Portal</span>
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
            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 ${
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
            </nav>
            <div className="p-4 border-t border-[#E2E8E5]">
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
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
              onRefreshStore={onRefreshStore}
              onNotify={onNotify}
            />
          )}

          {section === 'catalog' && (
            <AdminCatalog
              items={store.items}
              packages={store.packages}
              onRefreshStore={onRefreshStore}
              onNotify={onNotify}
            />
          )}

          {section === 'employees' && (
            <AdminEmployees
              employees={store.employees}
              orders={store.orders}
              periods={store.periods}
              adminName={`${currentUser.nama} (${currentUser.nik})`}
              onRefreshStore={onRefreshStore}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
