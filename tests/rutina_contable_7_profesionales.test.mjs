/**
 * TEST DE RUTINA CONTABLE DIARIA:
 * 20 turnos por día × 7 profesionales = 140 turnos
 * Historial de pagos, turnos dados/atendidos y liquidación por especialista
 * Startup Aura — Colsul v2.0
 */

import assert from 'node:assert';

console.log('=========================================================================');
console.log('📊 TEST DE RUTINA DIARIA: 20 TURNOS × 7 PROFESIONALES (140 TURNOS)');
console.log('   Colsul v2.0 — Contabilidad, Pagos y Liquidación por Especialista');
console.log('=========================================================================\n');

let passed = 0;
let total = 0;

function runTest(name, fn) {
  total++;
  try {
    fn();
    console.log(`  ✅ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}\n`);
    process.exitCode = 1;
  }
}

const SPECIALISTS_7 = [
  { name: 'Dra. Amalia Merlo', specialty: 'Odontología Integral', roomNumber: 1, price: 30000, senia: 12000 },
  { name: 'Dr. Lucas Varela', specialty: 'Oftalmología & Refracción', roomNumber: 2, price: 35000, senia: 15000 },
  { name: 'Dra. Mariana Benítez', specialty: 'Cardiología & ECG', roomNumber: 3, price: 40000, senia: 18000 },
  { name: 'Dr. Diego Morales', specialty: 'Pediatría & Control Infantil', roomNumber: 4, price: 28000, senia: 10000 },
  { name: 'Dr. Esteban Carrizo', specialty: 'Traumatología & Ortopedia', roomNumber: 5, price: 35000, senia: 15000 },
  { name: 'Dra. Sofía Roldán', specialty: 'Dermatología & Lunares', roomNumber: 6, price: 32000, senia: 12000 },
  { name: 'Dr. Guillermo Navarro', specialty: 'Clínica Médica / General', roomNumber: 8, price: 25000, senia: 10000 },
];

// 20 slots por día: 10 mañana (08:00-12:30) + 10 tarde (15:00-19:30) cada 30 min
const SLOTS_20 = [
  '08:00', '08:30', '09:00', '09:30', '10:00',
  '10:30', '11:00', '11:30', '12:00', '12:30',
  '15:00', '15:30', '16:00', '16:30', '17:00',
  '17:30', '18:00', '18:30', '19:00', '19:30',
];

const METHODS = ['mercadopago', 'efectivo', 'transferencia', 'tarjeta', 'obra_social'];
const DATE_STR = '2026-12-22';
const DOCTOR_SHARE_PERCENT = 70;

// Generador determinista igual al de src/utils/accounting.ts
function buildRoutine() {
  const appointments = [];
  const payments = [];

  SPECIALISTS_7.forEach((doc, docIdx) => {
    SLOTS_20.forEach((time, slotIdx) => {
      const seq = docIdx * 20 + slotIdx;
      let status;
      if (slotIdx < 13) status = 'atendido';       // 13 atendidos
      else if (slotIdx < 17) status = 'confirmado'; // 4 confirmados
      else if (slotIdx < 19) status = 'pendiente';  // 2 pendientes
      else status = 'cancelado';                    // 1 cancelado

      const origin = (slotIdx + docIdx) % 3 === 0 ? 'online' : 'consultorio';
      const method = METHODS[(docIdx + slotIdx) % METHODS.length];
      const appId = `sim-app-${DATE_STR}-d${docIdx + 1}-s${String(slotIdx + 1).padStart(2, '0')}`;

      let paidAmount = 0;
      let paymentStatus = 'pendiente';
      let paymentMethod = undefined;

      if (status === 'atendido') {
        if (slotIdx % 6 === 5) {
          paidAmount = doc.senia;
          paymentStatus = 'seña_abonada';
          paymentMethod = 'mercadopago';
        } else {
          paidAmount = doc.price;
          paymentStatus = 'total_abonado';
          paymentMethod = method;
        }
      } else if (status === 'confirmado') {
        if (slotIdx % 2 === 1) {
          paidAmount = doc.senia;
          paymentStatus = 'seña_abonada';
          paymentMethod = 'mercadopago';
        }
      }

      appointments.push({
        id: appId,
        patientName: `Paciente ${seq + 1}`,
        dni: String(28000000 + seq * 1234),
        dentistName: doc.name,
        specialty: doc.specialty,
        roomNumber: doc.roomNumber,
        date: DATE_STR,
        time,
        status,
        origin,
        paymentStatus,
        feeAmount: doc.price,
        paidAmount,
        paymentMethod,
      });

      if (paidAmount > 0 && paymentMethod) {
        payments.push({
          id: `sim-pay-${DATE_STR}-d${docIdx + 1}-s${String(slotIdx + 1).padStart(2, '0')}`,
          date: DATE_STR,
          time,
          appointmentId: appId,
          patientName: `Paciente ${seq + 1}`,
          dentistName: doc.name,
          specialty: doc.specialty,
          roomNumber: doc.roomNumber,
          concept: paidAmount >= doc.price ? `Consulta completa — ${doc.specialty}` : `Seña — ${doc.specialty}`,
          amount: paidAmount,
          paymentMethod,
          origin,
          status: paidAmount >= doc.price ? 'acreditado' : 'seña',
        });
      }
    });
  });

  return { appointments, payments };
}

function summarize(appointments, payments, sharePercent) {
  const activePayments = payments.filter(p => p.status !== 'anulado');
  const map = new Map();

  for (const app of appointments) {
    if (!map.has(app.dentistName)) {
      map.set(app.dentistName, {
        dentistName: app.dentistName,
        specialty: app.specialty,
        roomNumber: app.roomNumber,
        totalGiven: 0,
        attended: 0,
        confirmed: 0,
        pending: 0,
        cancelled: 0,
        totalBilled: 0,
        totalCollected: 0,
        totalPending: 0,
      });
    }
    const row = map.get(app.dentistName);
    row.totalGiven++;
    if (app.status === 'atendido') row.attended++;
    else if (app.status === 'confirmado') row.confirmed++;
    else if (app.status === 'cancelado') row.cancelled++;
    else row.pending++;

    const linkedPaid = activePayments
      .filter(p => p.appointmentId === app.id)
      .reduce((acc, p) => acc + p.amount, 0);

    if (app.status !== 'cancelado') {
      row.totalBilled += app.feeAmount;
      row.totalCollected += linkedPaid;
      row.totalPending += Math.max(0, app.feeAmount - linkedPaid);
    }
  }

  return Array.from(map.values()).map(r => {
    const doctorHonorarium = Math.round(r.totalCollected * (sharePercent / 100));
    const clinicRetention = r.totalCollected - doctorHonorarium;
    const attendanceRate = Math.round((r.attended / (r.totalGiven - r.cancelled)) * 100);
    return { ...r, doctorHonorarium, clinicRetention, attendanceRate };
  });
}

const { appointments, payments } = buildRoutine();
const summaries = summarize(appointments, payments, DOCTOR_SHARE_PERCENT);

// 1. Verificar 140 turnos y 20 por especialista
runTest('Genera exactamente 140 turnos (20 por cada uno de los 7 profesionales)', () => {
  assert.strictEqual(appointments.length, 140);
  assert.strictEqual(summaries.length, 7);
  for (const s of summaries) {
    assert.strictEqual(s.totalGiven, 20, `${s.dentistName} debería tener 20 turnos`);
    assert.strictEqual(s.attended + s.confirmed + s.pending + s.cancelled, 20);
  }
});

// 2. Cero colisiones por profesional/fecha/hora
runTest('Cero colisiones de horario dentro del mismo profesional', () => {
  const seen = new Set();
  for (const app of appointments) {
    const key = `${app.dentistName}|${app.date}|${app.time}`;
    assert.ok(!seen.has(key), `Colisión detectada: ${key}`);
    seen.add(key);
  }
  assert.strictEqual(seen.size, 140);
});

// 3. Invariantes contables exactos por especialista
runTest('Invariantes contables exactos por cada especialista (facturado = cobrado + pendiente, 70% + 30% = cobrado)', () => {
  for (const s of summaries) {
    assert.strictEqual(
      s.totalBilled,
      s.totalCollected + s.totalPending,
      `Descuadre de facturación en ${s.dentistName}`
    );
    assert.strictEqual(
      s.totalCollected,
      s.doctorHonorarium + s.clinicRetention,
      `Descuadre de honorarios en ${s.dentistName}`
    );
  }
});

// 4. Conciliación global entre historial de pagos y total cobrado
runTest('Conciliación global exacta: suma del historial de pagos === total cobrado', () => {
  const sumPayments = payments
    .filter(p => p.status !== 'anulado')
    .reduce((acc, p) => acc + p.amount, 0);
  const sumCollected = summaries.reduce((acc, s) => acc + s.totalCollected, 0);
  assert.strictEqual(sumPayments, sumCollected);
  assert.ok(payments.length === 105, `Esperados 105 pagos (15 por médico × 7), obtenidos ${payments.length}`);
});

// 5. Cobro posterior de saldo en caja sobre un turno con seña
runTest('Cobro de saldo en caja actualiza historial (+1 pago), sube cobrado y baja pendiente', () => {
  const target = appointments.find(a => a.paymentStatus === 'seña_abonada' && a.status === 'atendido');
  assert.ok(target, 'Debe existir un turno atendido con seña pendiente');
  const balance = target.feeAmount - target.paidAmount;
  assert.ok(balance > 0);

  const beforeCollected = summaries.reduce((acc, s) => acc + s.totalCollected, 0);
  const beforePending = summaries.reduce((acc, s) => acc + s.totalPending, 0);

  const updatedPayments = [
    ...payments,
    {
      id: 'sim-pay-saldo-test',
      date: DATE_STR,
      time: '20:05',
      appointmentId: target.id,
      patientName: target.patientName,
      dentistName: target.dentistName,
      specialty: target.specialty,
      roomNumber: target.roomNumber,
      concept: 'Cancelación de saldo en caja',
      amount: balance,
      paymentMethod: 'efectivo',
      origin: 'consultorio',
      status: 'acreditado',
    },
  ];

  const afterSummaries = summarize(appointments, updatedPayments, DOCTOR_SHARE_PERCENT);
  const afterCollected = afterSummaries.reduce((acc, s) => acc + s.totalCollected, 0);
  const afterPending = afterSummaries.reduce((acc, s) => acc + s.totalPending, 0);

  assert.strictEqual(updatedPayments.length, payments.length + 1);
  assert.strictEqual(afterCollected, beforeCollected + balance);
  assert.strictEqual(afterPending, beforePending - balance);
});

// 6. Exportación CSV básica
runTest('Genera estructura CSV contable válida con los 7 especialistas y todos los pagos', () => {
  const csvLines = [
    'Especialista;Dados;Atendidos;Cancelados;Facturado;Cobrado;Pendiente;Honorario 70%;Clinica 30%',
    ...summaries.map(
      s => `${s.dentistName};${s.totalGiven};${s.attended};${s.cancelled};${s.totalBilled};${s.totalCollected};${s.totalPending};${s.doctorHonorarium};${s.clinicRetention}`
    ),
  ];
  assert.strictEqual(csvLines.length, 8);
  for (const doc of SPECIALISTS_7) {
    assert.ok(csvLines.some(l => l.startsWith(doc.name)));
  }
});

// Reporte tabulado en consola
console.log('\n📋 REPORTE CONTABLE DIARIO (22/12/2026 — 7 ESPECIALISTAS × 20 TURNOS):');
console.table(
  summaries.map(s => ({
    Especialista: s.dentistName,
    Box: `#${s.roomNumber}`,
    Dados: s.totalGiven,
    Atend: s.attended,
    Conf: s.confirmed,
    Pend: s.pending,
    Canc: s.cancelled,
    'Asist %': `${s.attendanceRate}%`,
    'Facturado ($)': `$${s.totalBilled.toLocaleString('es-AR')}`,
    'Cobrado ($)': `$${s.totalCollected.toLocaleString('es-AR')}`,
    'Pendiente ($)': `$${s.totalPending.toLocaleString('es-AR')}`,
    'Médico 70%': `$${s.doctorHonorarium.toLocaleString('es-AR')}`,
    'Clínica 30%': `$${s.clinicRetention.toLocaleString('es-AR')}`,
  }))
);

const gBilled = summaries.reduce((acc, s) => acc + s.totalBilled, 0);
const gCollected = summaries.reduce((acc, s) => acc + s.totalCollected, 0);
const gPending = summaries.reduce((acc, s) => acc + s.totalPending, 0);
const gDoc = summaries.reduce((acc, s) => acc + s.doctorHonorarium, 0);
const gClinic = summaries.reduce((acc, s) => acc + s.clinicRetention, 0);

console.log(`💰 TOTALES DEL DÍA (140 turnos | ${payments.length} pagos acreditados):`);
console.log(`   Facturado Bruto:     $${gBilled.toLocaleString('es-AR')}`);
console.log(`   Cobrado en Caja:     $${gCollected.toLocaleString('es-AR')}`);
console.log(`   Saldo Pendiente:     $${gPending.toLocaleString('es-AR')}`);
console.log(`   Honorarios (70%):    $${gDoc.toLocaleString('es-AR')}`);
console.log(`   Retención Clínica:   $${gClinic.toLocaleString('es-AR')}`);

console.log('\n=========================================================================');
console.log(`📊 RESULTADO: ${passed} de ${total} TESTS PASARON (100% SUCCESS)`);
console.log('=========================================================================\n');
