import React, { useMemo, useState } from 'react';
import {
  Appointment,
  AppointmentPaymentStatus,
  Dentist,
  Patient,
  PaymentMethod,
  PaymentRecord,
} from '../types';
import {
  PAYMENT_METHOD_LABELS,
  buildAccountingCsv,
  computeGlobalAccountingTotals,
  computeSpecialistSummaries,
  getAppointmentFinancials,
  getSpecialtyTariff,
} from '../utils/accounting';
import { formatDateAR } from '../utils/whatsapp';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  FlaskConical,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
  AlertCircle,
  Clock,
  Receipt,
} from 'lucide-react';

interface AccountingProps {
  appointments: Appointment[];
  payments: PaymentRecord[];
  dentists: Dentist[];
  patients: Patient[];
  onRegisterPayment: (
    payment: PaymentRecord,
    updateAppointment?: {
      appointmentId: string;
      totalPaid: number;
      paymentStatus: AppointmentPaymentStatus;
      paymentMethod: PaymentMethod;
    }
  ) => void;
  onLoadRoutineSimulation: () => void;
  onClearRoutineSimulation: () => void;
  hasSimulationData: boolean;
}

const formatARS = (amount: number) =>
  `$${Math.round(amount).toLocaleString('es-AR')}`;

export const Accounting: React.FC<AccountingProps> = ({
  appointments,
  payments,
  dentists,
  patients,
  onRegisterPayment,
  onLoadRoutineSimulation,
  onClearRoutineSimulation,
  hasSimulationData,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];

  const [doctorSharePercent, setDoctorSharePercent] = useState<number>(70);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [activePreset, setActivePreset] = useState<'all' | 'today' | '7d' | 'month' | 'custom'>('all');
  const [selectedSpecialist, setSelectedSpecialist] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [detailTab, setDetailTab] = useState<'pagos' | 'turnos'>('pagos');

  // Modal registrar cobro
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [modalAppId, setModalAppId] = useState<string>('');
  const [modalPatientName, setModalPatientName] = useState<string>('');
  const [modalDni, setModalDni] = useState<string>('');
  const [modalDentistName, setModalDentistName] = useState<string>(dentists[0]?.name || '');
  const [modalSpecialty, setModalSpecialty] = useState<string>(dentists[0]?.specialty || 'Clínica Médica');
  const [modalRoom, setModalRoom] = useState<number>(dentists[0]?.roomNumber || 1);
  const [modalConcept, setModalConcept] = useState<string>('Cobro de consulta');
  const [modalAmount, setModalAmount] = useState<string>('');
  const [modalMethod, setModalMethod] = useState<PaymentMethod>('efectivo');
  const [modalError, setModalError] = useState<string>('');

  // Presets de fecha
  const applyDatePreset = (preset: 'all' | 'today' | '7d' | 'month') => {
    setActivePreset(preset);
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    const now = new Date();
    const endIso = now.toISOString().split('T')[0];
    if (preset === 'today') {
      setDateFrom(endIso);
      setDateTo(endIso);
    } else if (preset === '7d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      setDateFrom(start.toISOString().split('T')[0]);
      setDateTo(endIso);
    } else if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setDateFrom(start.toISOString().split('T')[0]);
      setDateTo(endIso);
    }
  };

  // Lista única de especialistas disponibles
  const allSpecialistNames = useMemo(() => {
    const names = new Set<string>();
    dentists.forEach(d => d.name && names.add(d.name));
    appointments.forEach(a => a.dentistName && names.add(a.dentistName));
    payments.forEach(p => p.dentistName && names.add(p.dentistName));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [dentists, appointments, payments]);

  // Filtros aplicados a turnos y pagos
  const dateFilteredAppointments = useMemo(() => {
    return appointments.filter(a => {
      if (dateFrom && a.date < dateFrom) return false;
      if (dateTo && a.date > dateTo) return false;
      return true;
    });
  }, [appointments, dateFrom, dateTo]);

  const dateFilteredPayments = useMemo(() => {
    return payments.filter(p => {
      if (dateFrom && p.date < dateFrom) return false;
      if (dateTo && p.date > dateTo) return false;
      return true;
    });
  }, [payments, dateFrom, dateTo]);

  // Resumen contable global por especialista (sobre rango de fechas)
  const allSummaries = useMemo(
    () =>
      computeSpecialistSummaries(
        dateFilteredAppointments,
        dateFilteredPayments,
        dentists,
        doctorSharePercent
      ),
    [dateFilteredAppointments, dateFilteredPayments, dentists, doctorSharePercent]
  );

  // Resumen visible según especialista seleccionado
  const visibleSummaries = useMemo(() => {
    if (selectedSpecialist === 'todos') return allSummaries;
    return allSummaries.filter(s => s.dentistName === selectedSpecialist);
  }, [allSummaries, selectedSpecialist]);

  const totals = useMemo(
    () => computeGlobalAccountingTotals(visibleSummaries),
    [visibleSummaries]
  );

  const maxCollected = useMemo(
    () => Math.max(1, ...allSummaries.map(s => s.totalCollected)),
    [allSummaries]
  );

  // Tablas de detalle filtradas por especialista + buscador
  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateFilteredPayments
      .filter(p => {
        if (selectedSpecialist !== 'todos' && p.dentistName !== selectedSpecialist) return false;
        if (!q) return true;
        return (
          p.patientName.toLowerCase().includes(q) ||
          (p.dni || '').toLowerCase().includes(q) ||
          p.concept.toLowerCase().includes(q) ||
          p.dentistName.toLowerCase().includes(q) ||
          (p.appointmentId || '').toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [dateFilteredPayments, selectedSpecialist, searchQuery]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateFilteredAppointments
      .filter(a => {
        if (selectedSpecialist !== 'todos' && a.dentistName !== selectedSpecialist) return false;
        if (!q) return true;
        return (
          a.patientName.toLowerCase().includes(q) ||
          (a.dni || '').toLowerCase().includes(q) ||
          a.dentistName.toLowerCase().includes(q) ||
          a.specialty.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [dateFilteredAppointments, selectedSpecialist, searchQuery]);

  // Turnos con saldo pendiente para el selector del modal
  const appointmentsWithBalance = useMemo(() => {
    return appointments
      .filter(a => a.status !== 'cancelado')
      .map(a => ({ app: a, fin: getAppointmentFinancials(a, payments) }))
      .filter(item => item.fin.pendingAmount > 0);
  }, [appointments, payments]);

  const openFreePaymentModal = () => {
    setModalError('');
    setModalAppId('');
    setModalPatientName(patients[0]?.name || '');
    setModalDni(patients[0]?.dni || '');
    const defaultDoc = dentists[0];
    setModalDentistName(defaultDoc?.name || '');
    setModalSpecialty(defaultDoc?.specialty || 'Clínica Médica');
    setModalRoom(defaultDoc?.roomNumber || 1);
    setModalConcept('Pago en caja / Consulta');
    setModalAmount('');
    setModalMethod('efectivo');
    setShowPaymentModal(true);
  };

  const openCollectBalanceModal = (app: Appointment) => {
    const fin = getAppointmentFinancials(app, payments);
    setModalError('');
    setModalAppId(app.id);
    setModalPatientName(app.patientName);
    setModalDni(app.dni || '');
    setModalDentistName(app.dentistName);
    setModalSpecialty(app.specialty);
    setModalRoom(app.roomNumber || 1);
    setModalConcept(`Cancelación de saldo — ${app.specialty}`);
    setModalAmount(String(fin.pendingAmount));
    setModalMethod('efectivo');
    setShowPaymentModal(true);
  };

  const handleSelectModalAppointment = (appId: string) => {
    setModalAppId(appId);
    if (!appId) return;
    const found = appointments.find(a => a.id === appId);
    if (!found) return;
    const fin = getAppointmentFinancials(found, payments);
    setModalPatientName(found.patientName);
    setModalDni(found.dni || '');
    setModalDentistName(found.dentistName);
    setModalSpecialty(found.specialty);
    setModalRoom(found.roomNumber || 1);
    setModalConcept(`Saldo turno ${formatDateAR(found.date)} ${found.time} hs — ${found.specialty}`);
    setModalAmount(String(fin.pendingAmount));
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    const numericAmount = Number(modalAmount);
    if (!numericAmount || numericAmount <= 0) {
      setModalError('Ingresá un monto mayor a $0.');
      return;
    }
    if (!modalPatientName.trim() || !modalDentistName.trim()) {
      setModalError('Indicá el paciente y el especialista.');
      return;
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const linkedApp = modalAppId ? appointments.find(a => a.id === modalAppId) : undefined;
    let updateInfo:
      | {
          appointmentId: string;
          totalPaid: number;
          paymentStatus: AppointmentPaymentStatus;
          paymentMethod: PaymentMethod;
        }
      | undefined = undefined;

    let payStatus: PaymentRecord['status'] = 'acreditado';

    if (linkedApp) {
      const fin = getAppointmentFinancials(linkedApp, payments);
      const newTotalPaid = fin.paidAmount + numericAmount;
      const isFull = newTotalPaid >= fin.feeAmount;
      payStatus = isFull ? 'acreditado' : 'seña';
      updateInfo = {
        appointmentId: linkedApp.id,
        totalPaid: newTotalPaid,
        paymentStatus: isFull ? 'total_abonado' : 'seña_abonada',
        paymentMethod: modalMethod,
      };
    }

    const newPayment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      date: linkedApp?.date || todayStr,
      time: timeStr,
      appointmentId: linkedApp?.id,
      patientId: linkedApp?.patientId,
      patientName: modalPatientName.trim(),
      dni: modalDni.trim() || undefined,
      dentistName: modalDentistName.trim(),
      specialty: modalSpecialty.trim() || 'Consulta Médica',
      roomNumber: modalRoom || getSpecialtyTariff(modalSpecialty).defaultRoom,
      concept: modalConcept.trim() || 'Pago de consulta',
      amount: numericAmount,
      paymentMethod: modalMethod,
      origin: linkedApp?.origin || 'consultorio',
      status: payStatus,
    };

    onRegisterPayment(newPayment, updateInfo);
    setShowPaymentModal(false);
  };

  const handleExportCsv = () => {
    const csv = buildAccountingCsv(visibleSummaries, filteredPayments, doctorSharePercent);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `contabilidad-colsul-${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const clinicSharePercent = 100 - doctorSharePercent;

  return (
    <div className="space-y-6">
      {/* Cabecera Principal */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-200 shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2 flex-wrap">
              <span>Contabilidad & Caja por Especialista</span>
              {hasSimulationData && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                  Simulación Activa (20 turnos/día · 7 médicos)
                </span>
              )}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Historial de pagos, turnos dados/atendidos y rendición de honorarios ({doctorSharePercent}% Profesional / {clinicSharePercent}% Clínica).
            </p>
          </div>
        </div>

        {/* Acciones de Cabecera */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Selector % Honorario */}
          <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">Honorario:</span>
            <select
              value={doctorSharePercent}
              onChange={e => setDoctorSharePercent(Number(e.target.value))}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-black text-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              {[50, 60, 65, 70, 75, 80, 85].map(pct => (
                <option key={pct} value={pct}>
                  {pct}% / {100 - pct}%
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={openFreePaymentModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Cobro</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={onLoadRoutineSimulation}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
            title="Genera 20 turnos diarios por cada uno de los 7 profesionales (140 turnos) con su historial de pagos"
          >
            <FlaskConical className="w-4 h-4" />
            <span>Simular Rutina (20 turnos/día · 7 médicos)</span>
          </button>

          {hasSimulationData && (
            <button
              type="button"
              onClick={onClearRoutineSimulation}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Limpiar Simulación</span>
            </button>
          )}
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Presets */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'today', label: 'Hoy' },
                { id: '7d', label: '7 días' },
                { id: 'month', label: 'Este Mes' },
              ] as const
            ).map(preset => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyDatePreset(preset.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activePreset === preset.id
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={dateFrom}
              onChange={e => {
                setDateFrom(e.target.value);
                setActivePreset('custom');
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              aria-label="Fecha desde"
            />
            <span className="text-slate-400">—</span>
            <input
              type="date"
              value={dateTo}
              onChange={e => {
                setDateTo(e.target.value);
                setActivePreset('custom');
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              aria-label="Fecha hasta"
            />
          </div>

          <select
            value={selectedSpecialist}
            onChange={e => setSelectedSpecialist(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-teal-500 focus:outline-none cursor-pointer"
          >
            <option value="todos">Todos los Especialistas ({allSummaries.length})</option>
            {allSpecialistNames.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Buscar paciente, DNI, concepto..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
          />
        </div>
      </div>

      {/* 4 KPI Cards Globales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400">Facturado Bruto</span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {formatARS(totals.totalBilled)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Honorarios {doctorSharePercent}%: <strong className="text-teal-700">{formatARS(totals.doctorHonorarium)}</strong> · Clínica {clinicSharePercent}%: <strong>{formatARS(totals.clinicRetention)}</strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-emerald-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-emerald-700">Total Cobrado en Caja</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-2">
            {formatARS(totals.totalCollected)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            MP: <strong>{formatARS(totals.byMethod.mercadopago)}</strong> · Efvo: <strong>{formatARS(totals.byMethod.efectivo)}</strong> · Otros:{' '}
            <strong>
              {formatARS(
                totals.byMethod.transferencia +
                  totals.byMethod.tarjeta +
                  totals.byMethod.obra_social
              )}
            </strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-amber-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-amber-700">Saldo Pendiente</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-600 mt-2">
            {formatARS(totals.totalPending)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Turnos activos por cobrar / completar saldo
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-sky-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-sky-700">Atendidos / Dados</span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {totals.attended}{' '}
            <span className="text-base font-bold text-slate-400">/ {totals.totalGiven}</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Asistencia: <strong className="text-sky-700">{totals.attendanceRate}%</strong> · Conf/Pend: <strong>{totals.confirmed + totals.pending}</strong> · Cancel: <strong className="text-rose-600">{totals.cancelled}</strong>
          </p>
        </div>
      </div>

      {/* Tabla de Rendición por Especialista */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <div>
            <h3 className="font-extrabold text-base text-slate-900">
              Rendición por Especialista ({visibleSummaries.length})
            </h3>
            <p className="text-xs text-slate-500">
              Hacé clic en un especialista para filtrar su historial de pagos y turnos abajo.
            </p>
          </div>
          {selectedSpecialist !== 'todos' && (
            <button
              type="button"
              onClick={() => setSelectedSpecialist('todos')}
              className="flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-teal-100 text-teal-800 hover:bg-teal-200 cursor-pointer"
            >
              <span>Filtrado: {selectedSpecialist}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Especialista / Box</th>
                <th className="py-3 px-3 text-center">Dados</th>
                <th className="py-3 px-3 text-center">Atend.</th>
                <th className="py-3 px-3 text-center">Conf./Pend.</th>
                <th className="py-3 px-3 text-center">Cancel.</th>
                <th className="py-3 px-3 text-center">Asist. %</th>
                <th className="py-3 px-3 text-right">Facturado</th>
                <th className="py-3 px-3 text-right">Cobrado</th>
                <th className="py-3 px-3 text-right">Pendiente</th>
                <th className="py-3 px-3 text-right">Honorario ({doctorSharePercent}%)</th>
                <th className="py-3 px-4 text-right">Clínica ({clinicSharePercent}%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleSummaries.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400">
                    No hay movimientos registrados con los filtros actuales. Probá el botón{' '}
                    <strong>Simular Rutina (20 turnos/día · 7 médicos)</strong> para ver una prueba completa.
                  </td>
                </tr>
              ) : (
                visibleSummaries.map(s => {
                  const pctBar = Math.round((s.totalCollected / maxCollected) * 100);
                  const isSelected = selectedSpecialist === s.dentistName;
                  return (
                    <tr
                      key={s.dentistName}
                      onClick={() =>
                        setSelectedSpecialist(isSelected ? 'todos' : s.dentistName)
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-teal-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4 min-w-[210px]">
                        <div className="font-extrabold text-slate-900">{s.dentistName}</div>
                        <div className="text-[11px] text-slate-500">
                          {s.specialty} · <span className="text-violet-700 font-bold">Box #{s.roomNumber}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full"
                            style={{ width: `${pctBar}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-black text-slate-800">{s.totalGiven}</td>
                      <td className="py-3 px-3 text-center font-bold text-emerald-700">{s.attended}</td>
                      <td className="py-3 px-3 text-center text-sky-700 font-semibold">
                        {s.confirmed + s.pending}
                      </td>
                      <td className="py-3 px-3 text-center text-rose-600 font-semibold">{s.cancelled}</td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700">
                          {s.attendanceRate}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                        {formatARS(s.totalBilled)}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-emerald-700 whitespace-nowrap">
                        {formatARS(s.totalCollected)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-amber-600 whitespace-nowrap">
                        {formatARS(s.totalPending)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-teal-800 whitespace-nowrap">
                        {formatARS(s.doctorHonorarium)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-800 whitespace-nowrap">
                        {formatARS(s.clinicRetention)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {visibleSummaries.length > 0 && (
              <tfoot className="bg-slate-900 text-white font-extrabold text-xs">
                <tr>
                  <td className="py-3 px-4">TOTALES GENERALES</td>
                  <td className="py-3 px-3 text-center">{totals.totalGiven}</td>
                  <td className="py-3 px-3 text-center text-emerald-300">{totals.attended}</td>
                  <td className="py-3 px-3 text-center text-sky-300">
                    {totals.confirmed + totals.pending}
                  </td>
                  <td className="py-3 px-3 text-center text-rose-300">{totals.cancelled}</td>
                  <td className="py-3 px-3 text-center">{totals.attendanceRate}%</td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {formatARS(totals.totalBilled)}
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-300 whitespace-nowrap">
                    {formatARS(totals.totalCollected)}
                  </td>
                  <td className="py-3 px-3 text-right text-amber-300 whitespace-nowrap">
                    {formatARS(totals.totalPending)}
                  </td>
                  <td className="py-3 px-3 text-right text-teal-300 whitespace-nowrap">
                    {formatARS(totals.doctorHonorarium)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {formatARS(totals.clinicRetention)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Panel Inferior: Historial de Pagos / Detalle de Turnos */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setDetailTab('pagos')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                detailTab === 'pagos'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Historial de Pagos ({filteredPayments.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setDetailTab('turnos')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                detailTab === 'turnos'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Detalle de Turnos & Cobros ({filteredAppointments.length})</span>
            </button>
          </div>

          <span className="text-[11px] font-semibold text-slate-500">
            Datos persistidos automáticamente en el navegador (almacenamiento local)
          </span>
        </div>

        {detailTab === 'pagos' ? (
          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="py-3 px-4">Fecha / Hora</th>
                  <th className="py-3 px-3">Paciente / DNI</th>
                  <th className="py-3 px-3">Especialista / Box</th>
                  <th className="py-3 px-3">Concepto</th>
                  <th className="py-3 px-3 text-center">Origen</th>
                  <th className="py-3 px-3 text-center">Medio</th>
                  <th className="py-3 px-3 text-center">Estado</th>
                  <th className="py-3 px-4 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      Aún no hay pagos registrados para este filtro.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="font-bold text-slate-800">{formatDateAR(p.date)}</span>
                        <span className="block text-[10px] text-slate-400">{p.time} hs</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-slate-900">{p.patientName}</span>
                        {p.dni && (
                          <span className="block text-[10px] text-slate-400 font-mono">
                            DNI {p.dni}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-800">{p.dentistName}</span>
                        <span className="block text-[10px] text-slate-500">
                          {p.specialty} · Box #{p.roomNumber || 1}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{p.concept}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            p.origin === 'online'
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {p.origin === 'online' ? 'Online' : 'Consultorio'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-700 whitespace-nowrap">
                        {PAYMENT_METHOD_LABELS[p.paymentMethod]}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.status === 'acreditado'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'seña'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {p.status === 'acreditado'
                            ? 'Acreditado'
                            : p.status === 'seña'
                            ? 'Seña'
                            : 'Anulado'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-black text-emerald-700 whitespace-nowrap">
                        {formatARS(p.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="py-3 px-4">Fecha / Hora</th>
                  <th className="py-3 px-3">Paciente</th>
                  <th className="py-3 px-3">Especialista / Box</th>
                  <th className="py-3 px-3 text-center">Estado Turno</th>
                  <th className="py-3 px-3 text-right">Arancel</th>
                  <th className="py-3 px-3 text-right">Cobrado</th>
                  <th className="py-3 px-3 text-right">Saldo</th>
                  <th className="py-3 px-4 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No hay turnos para este filtro.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map(app => {
                    const fin = getAppointmentFinancials(app, payments);
                    return (
                      <tr key={app.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="font-bold text-slate-800">{formatDateAR(app.date)}</span>
                          <span className="block text-[10px] text-slate-400">{app.time} hs</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900">{app.patientName}</span>
                          {app.dni && (
                            <span className="block text-[10px] text-slate-400 font-mono">
                              DNI {app.dni}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-800">{app.dentistName}</span>
                          <span className="block text-[10px] text-slate-500">
                            {app.specialty} · Box #{app.roomNumber || 1}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                              app.status === 'atendido'
                                ? 'bg-emerald-100 text-emerald-800'
                                : app.status === 'confirmado'
                                ? 'bg-sky-100 text-sky-800'
                                : app.status === 'cancelado'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {app.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                          {formatARS(fin.billableAmount)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                          {formatARS(fin.paidAmount)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-amber-600 whitespace-nowrap">
                          {formatARS(fin.pendingAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          {fin.pendingAmount > 0 ? (
                            <button
                              type="button"
                              onClick={() => openCollectBalanceModal(app)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              Cobrar Saldo
                            </button>
                          ) : app.status === 'cancelado' ? (
                            <span className="text-[10px] text-slate-400">Cancelado</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Saldado
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Registrar Cobro / Pago en Caja */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <Wallet className="w-5 h-5" />
                <div>
                  <h3 className="font-extrabold text-base leading-tight">
                    Registrar Cobro en Caja
                  </h3>
                  <p className="text-xs text-emerald-100">
                    Acreditá un saldo de turno o un ingreso contable
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="p-1 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Vincular a Turno con Saldo Pendiente (Opcional)
                </label>
                <select
                  value={modalAppId}
                  onChange={e => handleSelectModalAppointment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="">Ingreso libre / Sin turno vinculado</option>
                  {appointmentsWithBalance.map(({ app, fin }) => (
                    <option key={app.id} value={app.id}>
                      {formatDateAR(app.date)} {app.time} — {app.patientName} ({app.dentistName}) · Saldo {formatARS(fin.pendingAmount)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Paciente *
                  </label>
                  <input
                    type="text"
                    required
                    value={modalPatientName}
                    onChange={e => setModalPatientName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Especialista *
                  </label>
                  <select
                    value={modalDentistName}
                    onChange={e => {
                      const docName = e.target.value;
                      setModalDentistName(docName);
                      const doc = dentists.find(d => d.name === docName);
                      if (doc) {
                        setModalSpecialty(doc.specialty);
                        setModalRoom(doc.roomNumber || 1);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    {allSpecialistNames.map(n => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Monto ($) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={modalAmount}
                    onChange={e => setModalAmount(e.target.value)}
                    placeholder="Ej: 22000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Medio de Pago
                  </label>
                  <select
                    value={modalMethod}
                    onChange={e => setModalMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map(m => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Concepto
                </label>
                <input
                  type="text"
                  value={modalConcept}
                  onChange={e => setModalConcept(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {modalError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Cobro</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
