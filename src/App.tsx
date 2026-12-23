import React, { useState, useEffect } from 'react';
import { ActiveTab, Navbar } from './components/Navbar';
import { Odontogram } from './components/Odontogram';
import { SpecialtyRecordHub } from './components/specialties/SpecialtyRecordHub';
import { Appointments } from './components/Appointments';
import { Patients } from './components/Patients';
import { Budgets } from './components/Budgets';
import { Accounting } from './components/Accounting';
import { Settings } from './components/Settings';
import { Footer } from './components/Footer';
import { IntroScreen } from './components/IntroScreen';
import { MainMenu } from './components/MainMenu';
import { PatientBooking } from './components/PatientBooking';
import { Login } from './components/Login';
import { Registro } from './components/Registro';
import { DoctorBox } from './components/DoctorBox';
import { NewAppointmentTicket } from './components/NewAppointmentTicket';
import { INITIAL_PATIENTS, INITIAL_APPOINTMENTS, INITIAL_BUDGETS, CONDITION_METAS, DEFAULT_CLINIC_SCHEDULE } from './data/mockData';
import { SPECIALTIES_LIST, DEFAULT_PATIENT_SPECIALTIES } from './data/specialtiesData';
import { Patient, Appointment, Budget, ToothFinding, AppointmentStatus, AppointmentPaymentStatus, Dentist, ConditionType, ClinicalEvolution, ClinicScheduleConfig, PaymentRecord, PaymentMethod } from './types';
import { Calendar, Users, LogOut, Building2, Stethoscope, Sparkles } from 'lucide-react';
import { apiService } from './services/apiService';
import { generateDailyRoutineSimulation, getSpecialtyTariff } from './utils/accounting';

type AppPhase = 'intro' | 'main_menu' | 'booking' | 'login' | 'registro' | 'doctor_box' | 'app';

// Staff médico inicial para las 15 especialidades
const INITIAL_DOCTORS: Dentist[] = SPECIALTIES_LIST.map((spec, i) => ({
  id: `doc-${i + 1}`,
  name: spec.defaultDoctor,
  licenseNumber: `MP ${42000 + i * 314}`,
  specialty: spec.name,
  roomNumber: spec.defaultRoom,
  phone: '+54 9 11 4589-1234',
  email: `${spec.id}@colsul.com`,
  active: true
}));

// Pacientes con fichas de especialidades integradas
const ENRICHED_INITIAL_PATIENTS: Patient[] = INITIAL_PATIENTS.map(p => ({
  ...p,
  specialtiesData: DEFAULT_PATIENT_SPECIALTIES[p.id] || {}
}));

export const App: React.FC = () => {
  // ── TODOS los hooks siempre al tope (regla de React) ──
  const [appPhase, setAppPhase] = useState<AppPhase>('intro');
  const [usuarioActivo, setUsuarioActivo] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('specialties');

  // Estado con persistencia en localStorage
  const [patients, setPatients] = useState<Patient[]>(() => {
    const saved = localStorage.getItem('colsul_patients') || localStorage.getItem('odonto_patients');
    if (saved) {
      try { 
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(p => ({
            ...p,
            specialtiesData: p.specialtiesData || DEFAULT_PATIENT_SPECIALTIES[p.id] || {}
          }));
        }
      } catch (e) {}
    }
    return ENRICHED_INITIAL_PATIENTS;
  });

  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    const saved = localStorage.getItem('colsul_appointments') || localStorage.getItem('odonto_appointments');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return INITIAL_APPOINTMENTS;
  });

  const [budgets, setBudgets] = useState<Budget[]>(() => {
    const saved = localStorage.getItem('colsul_budgets') || localStorage.getItem('odonto_budgets');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return INITIAL_BUDGETS;
  });

  const [payments, setPayments] = useState<PaymentRecord[]>(() => {
    const saved = localStorage.getItem('colsul_payments');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    const saved = localStorage.getItem('colsul_patients') || localStorage.getItem('odonto_patients');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.length > 0) return parsed[0].id;
      } catch (e) {}
    }
    return ENRICHED_INITIAL_PATIENTS[0].id;
  });

  // Guardado reactivo en localStorage
  useEffect(() => {
    localStorage.setItem('colsul_patients', JSON.stringify(patients));
  }, [patients]);

  useEffect(() => {
    localStorage.setItem('colsul_appointments', JSON.stringify(appointments));
  }, [appointments]);

  useEffect(() => {
    localStorage.setItem('colsul_budgets', JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    localStorage.setItem('colsul_payments', JSON.stringify(payments));
  }, [payments]);

  // Estado de sincronización con MySQL en Ferozo
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');

  // Sincronización inicial y verificación de MySQL en Ferozo (DonWeb)
  useEffect(() => {
    let isMounted = true;
    const initDatabase = async () => {
      setSyncStatus('syncing');
      try {
        await apiService.setupDatabase();
        const remote = await apiService.fetchAllFromMySQL();
        if (remote && remote.patients && remote.patients.length > 0) {
          if (isMounted) {
            setPatients(remote.patients);
            if (remote.appointments && remote.appointments.length > 0) {
              setAppointments(remote.appointments);
            }
            if (remote.budgets && remote.budgets.length > 0) {
              setBudgets(remote.budgets);
            }
            if (remote.dentists && remote.dentists.length > 0) {
              setDentists(remote.dentists);
            } else {
              // Si MySQL no tiene profesionales guardados todavía, sincronizarlos
              dentists.forEach(d => apiService.saveDentist(d).catch(() => {}));
            }
            setSyncStatus('synced');
          }
        } else {
          // Si MySQL recién se inicializa, volcamos los datos iniciales
          await apiService.syncAllToMySQL(patients, appointments, budgets, dentists);
          if (isMounted) setSyncStatus('synced');
        }
      } catch (e) {
        console.warn('MySQL Ferozo offline o error de red:', e);
        if (isMounted) setSyncStatus('error');
      }
    };

    initDatabase();

    return () => {
      isMounted = false;
    };
  }, []);

  // Estado de Colores Personalizados para el Odontograma
  const [conditionColors, setConditionColors] = useState<Record<ConditionType, string>>(() => {
    const saved = localStorage.getItem('colsul_condition_colors') || localStorage.getItem('odonto_condition_colors');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    const defaults: Record<string, string> = {};
    Object.keys(CONDITION_METAS).forEach(key => {
      defaults[key] = CONDITION_METAS[key as ConditionType].color;
    });
    return defaults as Record<ConditionType, string>;
  });

  // Estado del ticket flotante de 10s
  const [latestTicketAppointment, setLatestTicketAppointment] = useState<Appointment | null>(null);

  // Estado del consultorio, horarios y staff de médicos
  const [clinicName, setClinicName] = useState<string>(() => {
    return localStorage.getItem('colsul_clinic_name') || 'Colsul';
  });
  const [clinicAddress, setClinicAddress] = useState<string>(() => {
    return localStorage.getItem('colsul_clinic_address') || 'Av. San Martín 1450, Policonsultorio Central';
  });
  const [clinicPhone, setClinicPhone] = useState<string>(() => {
    return localStorage.getItem('colsul_clinic_phone') || '+54 9 11 4589-1234';
  });

  useEffect(() => {
    localStorage.setItem('colsul_clinic_name', clinicName);
  }, [clinicName]);

  useEffect(() => {
    localStorage.setItem('colsul_clinic_address', clinicAddress);
  }, [clinicAddress]);

  useEffect(() => {
    localStorage.setItem('colsul_clinic_phone', clinicPhone);
  }, [clinicPhone]);

  const [clinicSchedule, setClinicSchedule] = useState<ClinicScheduleConfig>(() => {
    const saved = localStorage.getItem('colsul_clinic_schedule') || localStorage.getItem('odonto_clinic_schedule');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return DEFAULT_CLINIC_SCHEDULE;
  });

  const handleUpdateClinicSchedule = (newSchedule: ClinicScheduleConfig) => {
    setClinicSchedule(newSchedule);
    localStorage.setItem('colsul_clinic_schedule', JSON.stringify(newSchedule));
  };

  const [dentists, setDentists] = useState<Dentist[]>(() => {
    const saved = localStorage.getItem('colsul_dentists') || localStorage.getItem('odonto_dentists');
    if (saved) {
      try { 
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 10) return parsed;
      } catch (e) {}
    }
    return INITIAL_DOCTORS;
  });

  useEffect(() => {
    localStorage.setItem('colsul_dentists', JSON.stringify(dentists));
  }, [dentists]);

  const selectedPatient = patients.find(p => p.id === selectedPatientId) || patients[0];

  // Handlers para Colores del Odontograma
  const handleUpdateConditionColor = (conditionId: ConditionType, newColor: string) => {
    setConditionColors(prev => {
      const updated = { ...prev, [conditionId]: newColor };
      localStorage.setItem('colsul_condition_colors', JSON.stringify(updated));
      return updated;
    });
  };

  const handleResetConditionColors = () => {
    const defaults: Record<string, string> = {};
    Object.keys(CONDITION_METAS).forEach(key => {
      defaults[key] = CONDITION_METAS[key as ConditionType].color;
    });
    localStorage.setItem('colsul_condition_colors', JSON.stringify(defaults));
    setConditionColors(defaults as Record<ConditionType, string>);
  };

  // Handlers generales
  const handleUpdateOdontogramFindings = (patientId: string, newFindings: ToothFinding[]) => {
    setPatients(prev => prev.map(p =>
      p.id === patientId ? { ...p, odontogramFindings: newFindings } : p
    ));
  };

  const handleAddClinicalEvolution = (patientId: string, newEvolution: ClinicalEvolution) => {
    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        const updatedPatient = { ...p, evolutions: [newEvolution, ...(p.evolutions || [])] };
        apiService.savePatient(updatedPatient).catch(e => console.warn('Error al guardar evolución en MySQL:', e));
        return updatedPatient;
      }
      return p;
    }));
  };

  const handleUpdateClinicalEvolution = (patientId: string, updatedEvolution: ClinicalEvolution) => {
    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        const updatedEvoList = (p.evolutions || []).map(e =>
          e.id === updatedEvolution.id ? updatedEvolution : e
        );
        const updatedPatient = { ...p, evolutions: updatedEvoList };
        apiService.savePatient(updatedPatient).catch(e => console.warn('Error al actualizar evolución en MySQL:', e));
        return updatedPatient;
      }
      return p;
    }));
  };

  const handleDeleteClinicalEvolution = (patientId: string, evolutionId: string) => {
    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        const updatedEvo = (p.evolutions || []).filter(e => e.id !== evolutionId);
        const updatedPatient = { ...p, evolutions: updatedEvo };
        apiService.savePatient(updatedPatient).catch(e => console.warn('Error al eliminar evolución en MySQL:', e));
        return updatedPatient;
      }
      return p;
    }));
  };

  const handleSyncAllToMySQL = async () => {
    setSyncStatus('syncing');
    try {
      const res = await apiService.syncAllToMySQL(patients, appointments, budgets, dentists);
      if (res && res.success) {
        setSyncStatus('synced');
      } else {
        setSyncStatus('error');
      }
      return res;
    } catch (e) {
      setSyncStatus('error');
      return { success: false, message: 'Error de red' };
    }
  };

  const handleFetchAllFromMySQL = async () => {
    setSyncStatus('syncing');
    try {
      const data = await apiService.fetchAllFromMySQL();
      if (data && data.patients) {
        if (data.patients.length > 0) setPatients(data.patients);
        if (data.appointments.length > 0) setAppointments(data.appointments);
        if (data.budgets.length > 0) setBudgets(data.budgets);
        if (data.dentists && data.dentists.length > 0) setDentists(data.dentists);
        setSyncStatus('synced');
        return data;
      }
      setSyncStatus('error');
      return null;
    } catch (e) {
      setSyncStatus('error');
      return null;
    }
  };

  const handleCheckMySQL = async () => {
    return await apiService.setupDatabase();
  };

  const handleAddAppointment = (newApp: Appointment) => {
    const tariff = getSpecialtyTariff(newApp.specialty);
    const enrichedApp: Appointment = {
      ...newApp,
      feeAmount: newApp.feeAmount && newApp.feeAmount > 0 ? newApp.feeAmount : tariff.price,
      paidAmount: typeof newApp.paidAmount === 'number' ? newApp.paidAmount : 0,
    };

    setAppointments(prev => [enrichedApp, ...prev]);
    apiService.saveAppointment(enrichedApp).catch(e => console.warn('Error al guardar turno en MySQL:', e));

    // Si el turno ya ingresa con seña o pago total (ej. reserva online Mercado Pago), asentar en historial contable
    if (enrichedApp.paidAmount && enrichedApp.paidAmount > 0) {
      const paymentEntry: PaymentRecord = {
        id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date: enrichedApp.date,
        time: enrichedApp.time,
        appointmentId: enrichedApp.id,
        patientId: enrichedApp.patientId,
        patientName: enrichedApp.patientName,
        dni: enrichedApp.dni,
        dentistName: enrichedApp.dentistName,
        specialty: enrichedApp.specialty,
        roomNumber: enrichedApp.roomNumber || tariff.defaultRoom,
        concept:
          enrichedApp.paidAmount >= (enrichedApp.feeAmount || tariff.price)
            ? `Pago total turno — ${enrichedApp.specialty}`
            : `Seña turno — ${enrichedApp.specialty}`,
        amount: enrichedApp.paidAmount,
        paymentMethod: enrichedApp.paymentMethod || (enrichedApp.origin === 'online' ? 'mercadopago' : 'efectivo'),
        origin: enrichedApp.origin || 'consultorio',
        status: enrichedApp.paidAmount >= (enrichedApp.feeAmount || tariff.price) ? 'acreditado' : 'seña',
      };
      setPayments(prev => [paymentEntry, ...prev]);
    }
  };

  const handleRegisterPayment = (
    payment: PaymentRecord,
    updateAppointment?: {
      appointmentId: string;
      totalPaid: number;
      paymentStatus: AppointmentPaymentStatus;
      paymentMethod: PaymentMethod;
    }
  ) => {
    setPayments(prev => [payment, ...prev]);

    if (updateAppointment) {
      setAppointments(prev =>
        prev.map(app => {
          if (app.id === updateAppointment.appointmentId) {
            const updated: Appointment = {
              ...app,
              paidAmount: updateAppointment.totalPaid,
              paymentStatus: updateAppointment.paymentStatus,
              paymentMethod: updateAppointment.paymentMethod,
            };
            if (!updated.id.startsWith('sim-')) {
              apiService.saveAppointment(updated).catch(e => console.warn('Error al actualizar pago del turno en MySQL:', e));
            }
            return updated;
          }
          return app;
        })
      );
    }
  };

  const handleLoadRoutineSimulation = () => {
    const today = new Date().toISOString().split('T')[0];
    const sim = generateDailyRoutineSimulation(today, dentists);
    setAppointments(prev => [
      ...sim.appointments,
      ...prev.filter(a => !a.id.startsWith('sim-')),
    ]);
    setPayments(prev => [
      ...sim.payments,
      ...prev.filter(p => !p.id.startsWith('sim-')),
    ]);
  };

  const handleClearRoutineSimulation = () => {
    setAppointments(prev => prev.filter(a => !a.id.startsWith('sim-')));
    setPayments(prev => prev.filter(p => !p.id.startsWith('sim-')));
  };

  const hasSimulationData =
    appointments.some(a => a.id.startsWith('sim-')) ||
    payments.some(p => p.id.startsWith('sim-'));

  const handleUpdateAppointmentStatus = (id: string, status: AppointmentStatus) => {
    setAppointments(prev => prev.map(app => {
      if (app.id === id) {
        const u = { ...app, status };
        apiService.saveAppointment(u).catch(e => console.warn('Error al actualizar turno en MySQL:', e));
        return u;
      }
      return app;
    }));
  };

  const handleAddPatient = (newPatient: Patient) => {
    setPatients([newPatient, ...patients]);
    apiService.savePatient(newPatient).catch(e => console.warn('Error al guardar paciente en MySQL:', e));
  };

  const handleUpdatePatient = (updatedPatient: Patient) => {
    setPatients(prev => prev.map(p => p.id === updatedPatient.id ? updatedPatient : p));
    apiService.savePatient(updatedPatient).catch(e => console.warn('Error al actualizar paciente en MySQL:', e));
  };

  const handleAddBudget = (newBudget: Budget) => {
    setBudgets([newBudget, ...budgets]);
  };

  const handleUpdatePayment = (budgetId: string, addedPayment: number) => {
    setBudgets(prev => prev.map(b => {
      if (b.id === budgetId) {
        return { ...b, paidAmount: b.paidAmount + addedPayment };
      }
      return b;
    }));
  };

  // Handlers Médicos / Especialistas
  const handleAddDentist = (newDentist: Dentist) => {
    setDentists(prev => [newDentist, ...prev]);
    apiService.saveDentist(newDentist).catch(e => console.warn('Error al guardar médico en MySQL:', e));
  };

  const handleToggleDentistStatus = (id: string) => {
    setDentists(prev => prev.map(d => {
      if (d.id === id) {
        const u = { ...d, active: !d.active };
        apiService.saveDentist(u).catch(e => console.warn('Error al actualizar médico en MySQL:', e));
        return u;
      }
      return d;
    }));
  };

  const handleDeleteDentist = (id: string) => {
    setDentists(prev => prev.filter(d => d.id !== id));
    apiService.deleteDentist(id).catch(e => console.warn('Error al eliminar médico de MySQL:', e));
  };

  // Handler para Restaurar Backup Completo
  const handleRestoreBackupData = (backupData: any) => {
    if (backupData.clinicInfo) {
      if (backupData.clinicInfo.name) setClinicName(backupData.clinicInfo.name);
      if (backupData.clinicInfo.address) setClinicAddress(backupData.clinicInfo.address);
      if (backupData.clinicInfo.phone) setClinicPhone(backupData.clinicInfo.phone);
    }
    if (backupData.conditionColors) {
      setConditionColors(backupData.conditionColors);
      localStorage.setItem('colsul_condition_colors', JSON.stringify(backupData.conditionColors));
    }
    if (Array.isArray(backupData.dentists)) setDentists(backupData.dentists);
    if (Array.isArray(backupData.patients)) {
      setPatients(backupData.patients);
      if (backupData.patients.length > 0) setSelectedPatientId(backupData.patients[0].id);
    }
    if (Array.isArray(backupData.appointments)) setAppointments(backupData.appointments);
    if (Array.isArray(backupData.budgets)) setBudgets(backupData.budgets);
    if (Array.isArray(backupData.payments)) setPayments(backupData.payments);
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const todayAppointments = appointments.filter(a => a.date === todayStr);

  // ── Flujo de fases ──
  if (appPhase === 'intro') {
    return <IntroScreen onFinish={() => setAppPhase('main_menu')} />;
  }

  if (appPhase === 'main_menu') {
    return (
      <MainMenu
        onSelectConsultorio={() => setAppPhase('login')}
        onSelectReservarTurno={() => setAppPhase('booking')}
        onSelectDoctorBox={() => setAppPhase('doctor_box')}
        onReplayIntro={() => setAppPhase('intro')}
      />
    );
  }

  if (appPhase === 'booking') {
    return (
      <>
        <PatientBooking
          onBackToMenu={() => setAppPhase('main_menu')}
          onAddAppointment={handleAddAppointment}
          onTriggerTicket={(app) => setLatestTicketAppointment(app)}
          clinicSchedule={clinicSchedule}
          appointments={appointments}
          patients={patients}
          onAddPatient={handleAddPatient}
          dentists={dentists}
          clinicAddress={clinicAddress}
          clinicPhone={clinicPhone}
        />
        <NewAppointmentTicket
          appointment={latestTicketAppointment}
          onClose={() => setLatestTicketAppointment(null)}
          clinicAddress={clinicAddress}
          clinicPhone={clinicPhone}
        />
      </>
    );
  }

  if (appPhase === 'login') {
    return (
      <Login
        onLogin={(role) => { setUsuarioActivo(role); setAppPhase('registro'); }}
        onBackToMenu={() => setAppPhase('main_menu')}
      />
    );
  }

  if (appPhase === 'doctor_box') {
    return (
      <>
        <DoctorBox
          patients={patients}
          appointments={appointments}
          dentists={dentists}
          clinicSchedule={clinicSchedule}
          conditionColors={conditionColors}
          selectedPatientId={selectedPatientId}
          onSelectPatient={setSelectedPatientId}
          onAddAppointment={handleAddAppointment}
          onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
          onTriggerTicket={(app) => setLatestTicketAppointment(app)}
          onAddPatient={handleAddPatient}
          onUpdatePatient={handleUpdatePatient}
          onUpdateOdontogramFindings={handleUpdateOdontogramFindings}
          onAddClinicalEvolution={handleAddClinicalEvolution}
          onUpdateClinicalEvolution={handleUpdateClinicalEvolution}
          onDeleteClinicalEvolution={handleDeleteClinicalEvolution}
          clinicName={clinicName}
          clinicAddress={clinicAddress}
          syncStatus={syncStatus}
          onSyncNow={handleSyncAllToMySQL}
          onBackToMenu={() => setAppPhase('main_menu')}
        />
        <NewAppointmentTicket
          appointment={latestTicketAppointment}
          onClose={() => setLatestTicketAppointment(null)}
          clinicAddress={clinicAddress}
          clinicPhone={clinicPhone}
        />
      </>
    );
  }

  if (appPhase === 'registro') {
    return <Registro usuarioLogin={usuarioActivo} onDone={() => setAppPhase('app')} />;
  }

  // ── App principal ──
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 font-sans selection:bg-teal-500 selection:text-white relative">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        todayAppointmentsCount={todayAppointments.length}
        clinicName={clinicName}
        syncStatus={syncStatus}
        onSyncNow={handleSyncAllToMySQL}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">

        {/* Barra superior de Selección de Paciente y Estadísticas */}
        {(activeTab === 'specialties' || activeTab === 'odontogram') && (
          <div className="mb-6 bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <span className="text-xs font-bold uppercase text-slate-400">Paciente Activo:</span>
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="px-4 py-2 rounded-xl border border-teal-300 bg-teal-50 text-teal-900 font-bold text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none cursor-pointer"
              >
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{p.name} - DNI: {p.dni} ({p.healthInsurance})</option>
                ))}
              </select>
            </div>
            <div className="flex items-center space-x-4 text-xs font-semibold text-slate-500">
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-teal-600" /> {patients.length} Pacientes
              </span>
              <span className="flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-teal-600" /> 15 Especialidades
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-teal-600" /> 10 Consultorios
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-teal-600" /> {todayAppointments.length} Turnos Hoy
              </span>
              <button
                onClick={() => setAppPhase('main_menu')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors border border-slate-300"
              >
                <LogOut className="w-3.5 h-3.5 text-slate-600" />
                <span>Menú</span>
              </button>
            </div>
          </div>
        )}

        {/* 1. MÓDULOS MÉDICOS DE LAS 15 ESPECIALIDADES */}
        {(activeTab === 'specialties' || activeTab === 'odontogram') && (
          <SpecialtyRecordHub
            patient={selectedPatient}
            onUpdatePatient={handleUpdatePatient}
            onUpdateOdontogramFindings={handleUpdateOdontogramFindings}
            conditionColors={conditionColors}
            initialSpecialty={activeTab === 'odontogram' ? 'odontologia' : 'odontologia'}
          />
        )}

        {/* 2. TURNOS & AGENDA MULTIESPECIALIDAD */}
        {activeTab === 'appointments' && (
          <Appointments
            appointments={appointments}
            patients={patients}
            onAddAppointment={handleAddAppointment}
            onUpdateStatus={handleUpdateAppointmentStatus}
            onTriggerTicket={(app) => setLatestTicketAppointment(app)}
            clinicSchedule={clinicSchedule}
            dentists={dentists}
            onAddPatient={handleAddPatient}
            clinicAddress={clinicAddress}
          />
        )}

        {/* 3. HISTORIAS CLÍNICAS */}
        {activeTab === 'patients' && (
          <Patients
            patients={patients}
            selectedPatientId={selectedPatientId}
            onSelectPatient={setSelectedPatientId}
            onAddPatient={handleAddPatient}
            onUpdatePatient={handleUpdatePatient}
            onNavigateToOdontogram={(pId) => {
              setSelectedPatientId(pId);
              setActiveTab('specialties');
            }}
            onUpdateOdontogramFindings={handleUpdateOdontogramFindings}
            onAddClinicalEvolution={handleAddClinicalEvolution}
            onUpdateClinicalEvolution={handleUpdateClinicalEvolution}
            onDeleteClinicalEvolution={handleDeleteClinicalEvolution}
            conditionColors={conditionColors}
            dentists={dentists}
          />
        )}

        {/* 4. PRESUPUESTOS & ARANCELES */}
        {activeTab === 'budgets' && (
          <Budgets
            budgets={budgets}
            patients={patients}
            onAddBudget={handleAddBudget}
            onUpdatePayment={handleUpdatePayment}
          />
        )}

        {/* 5. CONTABILIDAD & CAJA POR ESPECIALISTA */}
        {activeTab === 'accounting' && (
          <Accounting
            appointments={appointments}
            payments={payments}
            dentists={dentists}
            patients={patients}
            onRegisterPayment={handleRegisterPayment}
            onLoadRoutineSimulation={handleLoadRoutineSimulation}
            onClearRoutineSimulation={handleClearRoutineSimulation}
            hasSimulationData={hasSimulationData}
          />
        )}

        {/* 6. CONFIGURACIÓN */}
        {activeTab === 'settings' && (
          <Settings
            clinicName={clinicName}
            onUpdateClinicName={setClinicName}
            clinicAddress={clinicAddress}
            onUpdateClinicAddress={setClinicAddress}
            clinicPhone={clinicPhone}
            onUpdateClinicPhone={setClinicPhone}
            dentists={dentists}
            onAddDentist={handleAddDentist}
            onToggleDentistStatus={handleToggleDentistStatus}
            onDeleteDentist={handleDeleteDentist}
            patients={patients}
            appointments={appointments}
            budgets={budgets}
            onRestoreBackupData={handleRestoreBackupData}
            conditionColors={conditionColors}
            onUpdateConditionColor={handleUpdateConditionColor}
            onResetConditionColors={handleResetConditionColors}
            clinicSchedule={clinicSchedule}
            onUpdateClinicSchedule={handleUpdateClinicSchedule}
            syncStatus={syncStatus}
            onSyncAllToMySQL={handleSyncAllToMySQL}
            onFetchAllFromMySQL={handleFetchAllFromMySQL}
            onCheckMySQL={handleCheckMySQL}
          />
        )}

      </main>

      <Footer />

      {/* Ticket Emergente de 10 Segundos */}
      <NewAppointmentTicket
        appointment={latestTicketAppointment}
        onClose={() => setLatestTicketAppointment(null)}
        clinicAddress={clinicAddress}
        clinicPhone={clinicPhone}
      />
    </div>
  );
};

export default App;
