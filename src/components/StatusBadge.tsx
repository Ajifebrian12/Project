import {
  CalendarClock,
  CheckCircle2,
  Clock,
  PackageCheck,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { OrderStatus, PeriodScheduleState, PeriodStatus } from '../types/koperasi';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const config: Record<
    OrderStatus,
    { classes: string; icon: typeof Clock; label: string }
  > = {
    Dipesan: {
      classes: 'text-amber-700 bg-amber-50 border-amber-200',
      icon: Clock,
      label: 'Dipesan',
    },
    'Dipesan ke Vendor': {
      classes: 'text-sky-700 bg-sky-50 border-sky-200',
      icon: ShoppingBag,
      label: 'Dipesan ke Vendor',
    },
    'Siap Diambil': {
      classes: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      icon: PackageCheck,
      label: 'Siap Diambil',
    },
    Selesai: {
      classes: 'text-slate-700 bg-slate-100 border-slate-200',
      icon: CheckCircle2,
      label: 'Selesai',
    },
    Dibatalkan: {
      classes: 'text-rose-700 bg-rose-50 border-rose-200',
      icon: XCircle,
      label: 'Dibatalkan',
    },
  };

  const { classes, icon: Icon, label } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function PeriodStatusBadge({
  status,
  scheduleState,
}: {
  status: PeriodStatus;
  scheduleState?: PeriodScheduleState;
}) {
  const effective: PeriodScheduleState =
    scheduleState ?? (status === 'Buka' ? 'Buka' : 'Sudah Tutup');

  if (effective === 'Buka') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-medium whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Order Sedang Buka</span>
      </span>
    );
  }
  if (effective === 'Belum Buka') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-amber-200 bg-amber-50 text-amber-800 text-xs font-medium whitespace-nowrap shrink-0">
        <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Belum Dibuka</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-100 text-slate-700 text-xs font-medium whitespace-nowrap shrink-0">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Periode Tutup</span>
    </span>
  );
}
