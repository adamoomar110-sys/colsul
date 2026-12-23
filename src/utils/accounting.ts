import {
  Appointment,
  AppointmentOrigin,
  AppointmentStatus,
  Dentist,
  PaymentMethod,
  PaymentRecord,
} from '../types';
import { SPECIALTIES_LIST } from '../data/specialtiesData';

export interface SpecialtyTariff {
  id: string;
  name: string;
  price: number;
  senia: number;
  defaultRoom: number;
}

export const SPECIALTY_TARIFFS: SpecialtyTariff[] = [
  { id: 'odontologia', name: 'Odontología Integral', price: 30000, senia: 12000, defaultRoom: 1 },
  { id: 'oftalmologia', name: 'Oftalmología & Refracción', price: 35000, senia: 15000, defaultRoom: 2 },
  { id: 'cardiologia', name: 'Cardiología & ECG', price: 40000, senia: 18000, defaultRoom: 3 },
  { id: 'pediatria', name: 'Pediatría & Control Infantil', price: 28000, senia: 10000, defaultRoom: 4 },
  { id: 'traumatologia', name: 'Traumatología & Ortopedia', price: 35000, senia: 15000, defaultRoom: 5 },
  { id: 'dermatologia', name: 'Dermatología & Lunares', price: 32000, senia: 12000, defaultRoom: 6 },
  { id: 'ginecologia', name: 'Ginecología & Obstetricia', price: 35000, senia: 15000, defaultRoom: 7 },
  { id: 'clinica_medica', name: 'Clínica Médica / General', price: 25000, senia: 10000, defaultRoom: 8 },
  { id: 'nutricion', name: 'Nutrición & Dietética', price: 26000, senia: 10000, defaultRoom: 9 },
  { id: 'kinesiologia', name: 'Kinesiología & Fisioterapia', price: 24000, senia: 9000, defaultRoom: 10 },
  { id: 'otorrinolaringologia', name: 'Otorrinolaringología (ORL)', price: 35000, senia: 15000, defaultRoom: 2 },
  { id: 'neumonologia', name: 'Neumonología & Espirometría', price: 38000, senia: 16000, defaultRoom: 3 },
  { id: 'neurologia', name: 'Neurología Clínica', price: 42000, senia: 18000, defaultRoom: 5 },
  { id: 'psicologia', name: 'Psicología & Salud Mental', price: 28000, senia: 10000, defaultRoom: 8 },
  { id: 'urologia', name: 'Urología & Próstata', price: 38000, senia: 16000, defaultRoom: 7 },
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  mercadopago: 'Mercado Pago',
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  obra_social: 'Obra Social',
  tarjeta: 'Tarjeta',
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

export function getSpecialtyTariff(specialtyNameOrId?: string): {
  price: number;
  senia: number;
  defaultRoom: number;
} {
  if (!specialtyNameOrId) {
    return { price: 30000, senia: 12000, defaultRoom: 1 };
  }
  const q = normalize(specialtyNameOrId);
  const qBase = normalize(specialtyNameOrId.split('&')[0].split('/')[0]);

  const found =
    SPECIALTY_TARIFFS.find(t => normalize(t.id) === q || normalize(t.name) === q) ||
    SPECIALTY_TARIFFS.find(t => {
      const tBase = normalize(t.name.split('&')[0].split('/')[0]);
      return tBase === qBase || q.includes(tBase) || tBase.includes(qBase) || q.includes(normalize(t.id));
    });

  if (!found) {
    return { price: 30000, senia: 12000, defaultRoom: 1 };
  }
  return { price: found.price, senia: found.senia, defaultRoom: found.defaultRoom };
}

export interface AppointmentFinancials {
  feeAmount: number;
  billableAmount: number;
  paidAmount: number;
  pendingAmount: number;
}

export function getAppointmentFinancials(
  app: Appointment,
  payments: PaymentRecord[]
): AppointmentFinancials {
  const tariff = getSpecialtyTariff(app.specialty);
  const feeAmount = app.feeAmount && app.feeAmount > 0 ? app.feeAmount : tariff.price;

  const linkedPayments = payments.filter(
    p => p.appointmentId === app.id && p.status !== 'anulado'
  );
  const sumLinked = linkedPayments.reduce((acc, p) => acc + p.amount, 0);

  let paidAmount = 0;
  if (linkedPayments.length > 0) {
    paidAmount = sumLinked;
  } else if (typeof app.paidAmount === 'number') {
    paidAmount = Math.max(0, app.paidAmount);
  } else if (app.paymentStatus === 'total_abonado') {
    paidAmount = feeAmount;
  } else if (app.paymentStatus === 'seña_abonada') {
    paidAmount = tariff.senia;
  }

  if (app.status === 'cancelado') {
    return {
      feeAmount,
      billableAmount: 0,
      paidAmount,
      pendingAmount: 0,
    };
  }

  const pendingAmount = Math.max(0, feeAmount - paidAmount);
  return {
    feeAmount,
    billableAmount: feeAmount,
    paidAmount,
    pendingAmount,
  };
}

export interface SpecialistAccountingSummary {
  dentistName: string;
  specialty: string;
  roomNumber: number;
  totalGiven: number;
  attended: number;
  confirmed: number;
  pending: number;
  cancelled: number;
  attendanceRate: number;
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  doctorHonorarium: number;
  clinicRetention: number;
  byMethod: Record<PaymentMethod, number>;
}

const emptyMethods = (): Record<PaymentMethod, number> => ({
  mercadopago: 0,
  efectivo: 0,
  transferencia: 0,
  obra_social: 0,
  tarjeta: 0,
});

export function computeSpecialistSummaries(
  appointments: Appointment[],
  payments: PaymentRecord[],
  dentists: Dentist[] = [],
  doctorSharePercent = 70
): SpecialistAccountingSummary[] {
  const safeShare = Math.min(100, Math.max(0, doctorSharePercent));
  const map = new Map<string, SpecialistAccountingSummary>();

  const ensureEntry = (name: string, fallbackSpec?: string, fallbackRoom?: number) => {
    const key = name.trim() || 'Sin asignar';
    let entry = map.get(key);
    if (!entry) {
      const doc = dentists.find(d => d.name.trim().toLowerCase() === key.toLowerCase());
      const tariff = getSpecialtyTariff(doc?.specialty || fallbackSpec);
      entry = {
        dentistName: key,
        specialty: doc?.specialty || fallbackSpec || 'Multiespecialidad',
        roomNumber: doc?.roomNumber || fallbackRoom || tariff.defaultRoom,
        totalGiven: 0,
        attended: 0,
        confirmed: 0,
        pending: 0,
        cancelled: 0,
        attendanceRate: 0,
        totalBilled: 0,
        totalCollected: 0,
        totalPending: 0,
        doctorHonorarium: 0,
        clinicRetention: 0,
        byMethod: emptyMethods(),
      };
      map.set(key, entry);
    }
    return entry;
  };

  // Map de pagos activos por appointmentId para imputar método de pago
  const activePayments = payments.filter(p => p.status !== 'anulado');
  const appointmentIdsInList = new Set(appointments.map(a => a.id));

  for (const app of appointments) {
    const entry = ensureEntry(app.dentistName, app.specialty, app.roomNumber);
    entry.totalGiven += 1;
    if (app.status === 'atendido') entry.attended += 1;
    else if (app.status === 'confirmado') entry.confirmed += 1;
    else if (app.status === 'cancelado') entry.cancelled += 1;
    else entry.pending += 1;

    const fin = getAppointmentFinancials(app, activePayments);
    entry.totalBilled += fin.billableAmount;
    entry.totalCollected += fin.paidAmount;
    entry.totalPending += fin.pendingAmount;

    // Imputar desglose por medio de pago
    const linked = activePayments.filter(p => p.appointmentId === app.id);
    if (linked.length > 0) {
      for (const p of linked) {
        entry.byMethod[p.paymentMethod] += p.amount;
      }
    } else if (fin.paidAmount > 0) {
      const fallbackMethod: PaymentMethod =
        app.paymentMethod || (app.origin === 'online' ? 'mercadopago' : 'efectivo');
      entry.byMethod[fallbackMethod] += fin.paidAmount;
    }
  }

  // Sumar pagos libres / no vinculados a un turno dentro del filtro
  for (const p of activePayments) {
    if (!p.appointmentId || !appointmentIdsInList.has(p.appointmentId)) {
      const entry = ensureEntry(p.dentistName, p.specialty, p.roomNumber);
      entry.totalCollected += p.amount;
      entry.byMethod[p.paymentMethod] += p.amount;
    }
  }

  const results = Array.from(map.values()).map(entry => {
    const activeCount = entry.totalGiven - entry.cancelled;
    const attendanceRate = activeCount > 0 ? Math.round((entry.attended / activeCount) * 100) : 0;
    const doctorHonorarium = Math.round(entry.totalCollected * (safeShare / 100));
    const clinicRetention = entry.totalCollected - doctorHonorarium;
    return {
      ...entry,
      attendanceRate,
      doctorHonorarium,
      clinicRetention,
    };
  });

  return results.sort((a, b) => {
    if (b.totalCollected !== a.totalCollected) return b.totalCollected - a.totalCollected;
    return b.totalGiven - a.totalGiven;
  });
}

export interface GlobalAccountingTotals {
  totalGiven: number;
  attended: number;
  confirmed: number;
  pending: number;
  cancelled: number;
  attendanceRate: number;
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  doctorHonorarium: number;
  clinicRetention: number;
  byMethod: Record<PaymentMethod, number>;
}

export function computeGlobalAccountingTotals(
  summaries: SpecialistAccountingSummary[]
): GlobalAccountingTotals {
  const byMethod = emptyMethods();
  let totalGiven = 0;
  let attended = 0;
  let confirmed = 0;
  let pending = 0;
  let cancelled = 0;
  let totalBilled = 0;
  let totalCollected = 0;
  let totalPending = 0;
  let doctorHonorarium = 0;
  let clinicRetention = 0;

  for (const s of summaries) {
    totalGiven += s.totalGiven;
    attended += s.attended;
    confirmed += s.confirmed;
    pending += s.pending;
    cancelled += s.cancelled;
    totalBilled += s.totalBilled;
    totalCollected += s.totalCollected;
    totalPending += s.totalPending;
    doctorHonorarium += s.doctorHonorarium;
    clinicRetention += s.clinicRetention;
    (Object.keys(byMethod) as PaymentMethod[]).forEach(m => {
      byMethod[m] += s.byMethod[m];
    });
  }

  const activeCount = totalGiven - cancelled;
  const attendanceRate = activeCount > 0 ? Math.round((attended / activeCount) * 100) : 0;

  return {
    totalGiven,
    attended,
    confirmed,
    pending,
    cancelled,
    attendanceRate,
    totalBilled,
    totalCollected,
    totalPending,
    doctorHonorarium,
    clinicRetention,
    byMethod,
  };
}

const escapeCsv = (val: string | number | undefined): string => {
  const str = String(val ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export function buildAccountingCsv(
  summaries: SpecialistAccountingSummary[],
  payments: PaymentRecord[],
  doctorSharePercent: number
): string {
  const lines: string[] = [];
  const clinicPercent = 100 - doctorSharePercent;

  lines.push('1. LIQUIDACION Y TURNOS POR ESPECIALISTA');
  lines.push(
    [
      'Especialista',
      'Especialidad',
      'Box',
      'Turnos Dados',
      'Atendidos',
      'Confirmados',
      'Pendientes',
      'Cancelados',
      'Asistencia %',
      'Facturado ($)',
      'Cobrado ($)',
      'Saldo Pendiente ($)',
      `Honorario Medico ${doctorSharePercent}% ($)`,
      `Clinica ${clinicPercent}% ($)`,
    ].join(';')
  );

  for (const s of summaries) {
    lines.push(
      [
        escapeCsv(s.dentistName),
        escapeCsv(s.specialty),
        `Box #${s.roomNumber}`,
        s.totalGiven,
        s.attended,
        s.confirmed,
        s.pending,
        s.cancelled,
        `${s.attendanceRate}%`,
        s.totalBilled,
        s.totalCollected,
        s.totalPending,
        s.doctorHonorarium,
        s.clinicRetention,
      ].join(';')
    );
  }

  const globals = computeGlobalAccountingTotals(summaries);
  lines.push(
    [
      'TOTALES GENERALES',
      '-',
      '-',
      globals.totalGiven,
      globals.attended,
      globals.confirmed,
      globals.pending,
      globals.cancelled,
      `${globals.attendanceRate}%`,
      globals.totalBilled,
      globals.totalCollected,
      globals.totalPending,
      globals.doctorHonorarium,
      globals.clinicRetention,
    ].join(';')
  );

  lines.push('');
  lines.push('2. HISTORIAL DETALLADO DE PAGOS Y CAJA');
  lines.push(
    [
      'ID Pago',
      'Fecha',
      'Hora',
      'ID Turno',
      'Paciente',
      'DNI',
      'Especialista',
      'Especialidad',
      'Box',
      'Concepto',
      'Origen',
      'Medio de Pago',
      'Estado',
      'Monto ($)',
    ].join(';')
  );

  for (const p of payments) {
    lines.push(
      [
        escapeCsv(p.id),
        escapeCsv(p.date),
        escapeCsv(p.time),
        escapeCsv(p.appointmentId || '-'),
        escapeCsv(p.patientName),
        escapeCsv(p.dni || '-'),
        escapeCsv(p.dentistName),
        escapeCsv(p.specialty),
        `Box #${p.roomNumber || 1}`,
        escapeCsv(p.concept),
        escapeCsv(p.origin === 'online' ? 'Online' : 'Consultorio'),
        escapeCsv(PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod),
        escapeCsv(p.status),
        p.amount,
      ].join(';')
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

const SIM_SLOTS_20: string[] = [
  '08:00', '08:30', '09:00', '09:30', '10:00',
  '10:30', '11:00', '11:30', '12:00', '12:30',
  '15:00', '15:30', '16:00', '16:30', '17:00',
  '17:30', '18:00', '18:30', '19:00', '19:30',
];

const SIM_PATIENT_FIRST = [
  'Juan', 'María', 'Carlos', 'Lucía', 'Martín', 'Sofía', 'Diego', 'Valentina',
  'Nicolás', 'Camila', 'Federico', 'Florencia', 'Tomás', 'Julieta', 'Matías',
  'Paula', 'Agustín', 'Carolina', 'Ramiro', 'Agustina',
];

const SIM_PATIENT_LAST = [
  'Gómez', 'Fernández', 'Rodríguez', 'López', 'Martínez', 'Pérez', 'Sánchez',
  'Romero', 'Torres', 'Díaz', 'Alvarez', 'Ruiz', 'Silva', 'Moreno', 'Herrera',
];

const DEFAULT_7_ROOMS = [1, 2, 3, 4, 5, 6, 8];
const METHODS_CYCLE: PaymentMethod[] = [
  'mercadopago',
  'efectivo',
  'transferencia',
  'tarjeta',
  'obra_social',
];

/**
 * Genera una simulación determinista de 20 turnos por día para 7 profesionales (140 turnos)
 * junto con su historial completo de pagos y cobros acreditados.
 */
export function generateDailyRoutineSimulation(
  dateStr: string,
  dentists: Dentist[] = []
): { appointments: Appointment[]; payments: PaymentRecord[] } {
  // Seleccionar exactamente 7 profesionales distintos
  const activeDocs = dentists.filter(d => d.active);
  const pickedDocs: Array<{ name: string; specialty: string; roomNumber: number }> = [];

  for (const roomNum of DEFAULT_7_ROOMS) {
    if (pickedDocs.length >= 7) break;
    const doc = activeDocs.find(
      d => d.roomNumber === roomNum && !pickedDocs.some(p => p.name === d.name)
    );
    if (doc) {
      pickedDocs.push({
        name: doc.name,
        specialty: doc.specialty,
        roomNumber: doc.roomNumber || roomNum,
      });
    } else {
      const spec = SPECIALTIES_LIST.find(s => s.defaultRoom === roomNum) || SPECIALTIES_LIST[pickedDocs.length];
      pickedDocs.push({
        name: spec.defaultDoctor,
        specialty: spec.name,
        roomNumber: spec.defaultRoom,
      });
    }
  }

  // Si faltara alguno, completar desde activeDocs o SPECIALTIES_LIST
  for (const d of activeDocs) {
    if (pickedDocs.length >= 7) break;
    if (!pickedDocs.some(p => p.name === d.name)) {
      pickedDocs.push({
        name: d.name,
        specialty: d.specialty,
        roomNumber: d.roomNumber || pickedDocs.length + 1,
      });
    }
  }

  const appointments: Appointment[] = [];
  const payments: PaymentRecord[] = [];

  pickedDocs.slice(0, 7).forEach((doc, docIdx) => {
    const tariff = getSpecialtyTariff(doc.specialty);

    SIM_SLOTS_20.forEach((time, slotIdx) => {
      const seq = docIdx * 20 + slotIdx;
      const first = SIM_PATIENT_FIRST[(seq + docIdx * 3) % SIM_PATIENT_FIRST.length];
      const last = SIM_PATIENT_LAST[(seq * 2 + docIdx) % SIM_PATIENT_LAST.length];
      const patientName = `${first} ${last}`;
      const dniNum = 28000000 + seq * 71423;
      const dni = `${String(dniNum).slice(0, 2)}.${String(dniNum).slice(2, 5)}.${String(dniNum).slice(5, 8)}`;
      const phone = `11 ${4000 + ((seq * 37) % 5999)}-${1000 + ((seq * 91) % 8999)}`;

      // Distribución realista sobre los 20 turnos de cada profesional:
      // 13 atendidos (65%), 4 confirmados (20%), 2 pendientes (10%), 1 cancelado (5%)
      let status: AppointmentStatus;
      if (slotIdx < 13) status = 'atendido';
      else if (slotIdx < 17) status = 'confirmado';
      else if (slotIdx < 19) status = 'pendiente';
      else status = 'cancelado';

      const origin: AppointmentOrigin = (slotIdx + docIdx) % 3 === 0 ? 'online' : 'consultorio';
      const method = METHODS_CYCLE[(docIdx + slotIdx) % METHODS_CYCLE.length];
      const appId = `sim-app-${dateStr}-d${docIdx + 1}-s${String(slotIdx + 1).padStart(2, '0')}`;

      let paidAmount = 0;
      let paymentStatus: Appointment['paymentStatus'] = 'pendiente';
      let paymentMethod: PaymentMethod | undefined = undefined;

      if (status === 'atendido') {
        // 11 pagos totales y 2 con seña pendiente de completar
        if (slotIdx % 6 === 5) {
          paidAmount = tariff.senia;
          paymentStatus = 'seña_abonada';
          paymentMethod = 'mercadopago';
        } else {
          paidAmount = tariff.price;
          paymentStatus = 'total_abonado';
          paymentMethod = method;
        }
      } else if (status === 'confirmado') {
        // Confirmados: 2 con seña online MP, 2 a abonar en consultorio
        if (slotIdx % 2 === 1) {
          paidAmount = tariff.senia;
          paymentStatus = 'seña_abonada';
          paymentMethod = 'mercadopago';
        } else {
          paidAmount = 0;
          paymentStatus = 'pendiente';
        }
      } else {
        // Pendientes o cancelados sin cobro registrado
        paidAmount = 0;
        paymentStatus = 'pendiente';
      }

      const app: Appointment = {
        id: appId,
        patientId: `sim-pat-${seq + 1}`,
        patientName,
        patientPhone: phone,
        dni,
        dentistName: doc.name,
        date: dateStr,
        time,
        specialty: doc.specialty,
        roomNumber: doc.roomNumber,
        status,
        origin,
        paymentStatus,
        feeAmount: tariff.price,
        paidAmount,
        paymentMethod,
        notes: `Rutina simulada (${origin === 'online' ? 'Reserva Online' : 'Recepción / Box'})`,
      };
      appointments.push(app);

      if (paidAmount > 0 && paymentMethod) {
        payments.push({
          id: `sim-pay-${dateStr}-d${docIdx + 1}-s${String(slotIdx + 1).padStart(2, '0')}`,
          date: dateStr,
          time,
          appointmentId: appId,
          patientId: app.patientId,
          patientName,
          dni,
          dentistName: doc.name,
          specialty: doc.specialty,
          roomNumber: doc.roomNumber,
          concept:
            paidAmount >= tariff.price
              ? `Consulta completa — ${doc.specialty}`
              : `Seña de turno — ${doc.specialty}`,
          amount: paidAmount,
          paymentMethod,
          origin,
          status: paidAmount >= tariff.price ? 'acreditado' : 'seña',
        });
      }
    });
  });

  return { appointments, payments };
}
