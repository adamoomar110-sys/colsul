import React, { useEffect, useMemo, useState } from 'react';
import {
  Appointment,
  AppointmentStatus,
  ClinicScheduleConfig,
  ClinicalEvolution,
  ConditionType,
  Dentist,
  MedicalSpecialty,
  Patient,
  ToothFinding,
} from '../types';
import { SPECIALTIES_LIST } from '../data/specialtiesData';
import {
  generateTimeSlotsFromSchedule,
  getDayOfWeekKey,
} from '../data/mockData';
import {
  buildAppointmentWhatsAppText,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { getSpecialtyTariff } from '../utils/accounting';
import { Patients } from './Patients';
import { SpecialtyRecordHub } from './specialties/SpecialtyRecordHub';
import { Footer } from './Footer';
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  DoorOpen,
  FileText,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Stethoscope,
  Ticket,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface DoctorBoxProps {
  patients: Patient[];
  appointments: Appointment[];
  dentists: Dentist[];
  clinicSchedule: ClinicScheduleConfig;
  conditionColors: Record<ConditionType, string>;
  selectedPatientId: string;
  onSelectPatient: (id: string) => void;
  onAddAppointment: (app: Appointment) => void;
  onUpdateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  onTriggerTicket: (app: Appointment) => void;
  onAddPatient: (p: Patient) => void;
  onUpdatePatient: (p: Patient) => void;
  onUpdateOdontogramFindings: (patientId: string, newFindings: ToothFinding[]) => void;
  onAddClinicalEvolution: (patientId: string, newEvolution: ClinicalEvolution) => void;
  onUpdateClinicalEvolution: (patientId: string, updatedEvolution: ClinicalEvolution) => void;
  onDeleteClinicalEvolution: (patientId: string, evolutionId: string) => void;
  clinicName?: string;
  clinicAddress?: string;
  syncStatus?: 'idle' | 'syncing' | 'synced' | 'error';
  onSyncNow?: () => void;
  onBackToMenu: () => void;
}

type BoxTab = 'agenda' | 'historias' | 'especialidad';

interface SavedBoxConfig {
  roomNumber: number;
  doctorId: string;
}

const STORAGE_KEY = 'colsul_active_box';

const resolveSpecialtyId = (specialtyNameOrId?: string): MedicalSpecialty => {
  if (!specialtyNameOrId) return 'clinica_medica';
  const norm = specialtyNameOrId.trim().toLowerCase();
  const byId = SPECIALTIES_LIST.find(s => s.id.toLowerCase() === norm);
  if (byId) return byId.id;
  const byName = SPECIALTIES_LIST.find(
    s =>
      s.name.toLowerCase() === norm ||
      norm.includes(s.id.toLowerCase()) ||
      s.name.toLowerCase().includes(norm)
  );
  return byName ? byName.id : 'clinica_medica';
};

export const DoctorBox: React.FC<DoctorBoxProps> = ({
  patients,
  appointments,
  dentists,
  clinicSchedule,
  conditionColors,
  selectedPatientId,
  onSelectPatient,
  onAddAppointment,
  onUpdateAppointmentStatus,
  onTriggerTicket,
  onAddPatient,
  onUpdatePatient,
  onUpdateOdontogramFindings,
  onAddClinicalEvolution,
  onUpdateClinicalEvolution,
  onDeleteClinicalEvolution,
  clinicName = 'Colsul',
  clinicAddress,
  syncStatus = 'synced',
  onSyncNow,
  onBackToMenu,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];

  // Profesionales activos (fallback seguro con SPECIALTIES_LIST si llegara vacío)
  const activeDentists = useMemo<Dentist[]>(() => {
    const active = dentists.filter(d => d.active);
    if (active.length > 0) return active;
    if (dentists.length > 0) return dentists;
    return SPECIALTIES_LIST.map((spec, i) => ({
      id: `doc-${i + 1}`,
      name: spec.defaultDoctor,
      licenseNumber: `MP ${42000 + i * 314}`,
      specialty: spec.name,
      roomNumber: spec.defaultRoom,
      phone: '+54 9 11 4589-1234',
      email: `${spec.id}@colsul.com`,
      active: true,
    }));
  }, [dentists]);

  // Leer última configuración guardada en la PC del box
  const initialSaved = useMemo<SavedBoxConfig | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.roomNumber === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignorar
    }
    return null;
  }, []);

  const [isBoxOpen, setIsBoxOpen] = useState(false);
  const [activeBoxRoom, setActiveBoxRoom] = useState<number>(initialSaved?.roomNumber || 1);
  const [activeDoctorId, setActiveDoctorId] = useState<string>(() => {
    const targetRoom = initialSaved?.roomNumber || 1;
    if (initialSaved?.doctorId) {
      const savedDoc = activeDentists.find(d => d.id === initialSaved.doctorId);
      if (savedDoc && savedDoc.roomNumber === targetRoom) {
        return savedDoc.id;
      }
    }
    const forRoom = activeDentists.find(d => d.roomNumber === targetRoom);
    return forRoom?.id || activeDentists[0]?.id || '';
  });

  const [boxTab, setBoxTab] = useState<BoxTab>('agenda');

  // Filtros de Agenda
  const [filterDate, setFilterDate] = useState<string>(todayStr);
  const [showAllDays, setShowAllDays] = useState<boolean>(false);
  const [scope, setScope] = useState<'my_box' | 'all_clinic'>('my_box');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal "Dar Turno desde el Box"
  const [showNewAppModal, setShowNewAppModal] = useState<boolean>(false);
  const [isNewPatientMode, setIsNewPatientMode] = useState<boolean>(false);
  const [patientFilterText, setPatientFilterText] = useState<string>('');
  const [modalPatientId, setModalPatientId] = useState<string>(selectedPatientId || patients[0]?.id || '');
  const [newPatName, setNewPatName] = useState<string>('');
  const [newPatDni, setNewPatDni] = useState<string>('');
  const [newPatPhone, setNewPatPhone] = useState<string>('');
  const [newPatInsurance, setNewPatInsurance] = useState<string>('Particular');
  const [modalRoom, setModalRoom] = useState<number>(activeBoxRoom);
  const [modalDoctorName, setModalDoctorName] = useState<string>('');
  const [modalSpecialty, setModalSpecialty] = useState<string>('');
  const [modalDate, setModalDate] = useState<string>(todayStr);
  const [modalTime, setModalTime] = useState<string>('09:00');
  const [modalNotes, setModalNotes] = useState<string>('');
  const [modalError, setModalError] = useState<string>('');

  // Médico activo del Box
  const activeDoctor = useMemo(() => {
    return (
      activeDentists.find(d => d.id === activeDoctorId) ||
      activeDentists.find(d => d.roomNumber === activeBoxRoom) ||
      activeDentists[0]
    );
  }, [activeDentists, activeDoctorId, activeBoxRoom]);

  const activeSpecialtyId = useMemo<MedicalSpecialty>(() => {
    return resolveSpecialtyId(activeDoctor?.specialty);
  }, [activeDoctor]);

  const activeSpecialtyMeta = useMemo(() => {
    return SPECIALTIES_LIST.find(s => s.id === activeSpecialtyId) || SPECIALTIES_LIST[0];
  }, [activeSpecialtyId]);

  const selectedPatient = useMemo(() => {
    return patients.find(p => p.id === selectedPatientId) || patients[0];
  }, [patients, selectedPatientId]);

  // Turnos de hoy para el Box / Médico activo
  const boxTodayAppointments = useMemo(() => {
    return appointments.filter(
      a =>
        a.date === todayStr &&
        (a.roomNumber === activeBoxRoom ||
          (!a.roomNumber && activeDoctor && a.dentistName === activeDoctor.name))
    );
  }, [appointments, todayStr, activeBoxRoom, activeDoctor]);

  // Lista filtrada para la Agenda
  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments
      .filter(a => {
        if (!showAllDays && filterDate && a.date !== filterDate) return false;
        if (scope === 'my_box') {
          const matchesRoom = a.roomNumber === activeBoxRoom;
          const matchesDoc = activeDoctor ? a.dentistName === activeDoctor.name : false;
          if (!matchesRoom && !matchesDoc) return false;
        }
        if (q) {
          const matchText =
            a.patientName.toLowerCase().includes(q) ||
            (a.dni || '').toLowerCase().includes(q) ||
            a.dentistName.toLowerCase().includes(q) ||
            a.specialty.toLowerCase().includes(q) ||
            (a.notes || '').toLowerCase().includes(q);
          if (!matchText) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const keyA = `${a.date} ${a.time}`;
        const keyB = `${b.date} ${b.time}`;
        return keyA.localeCompare(keyB);
      });
  }, [appointments, showAllDays, filterDate, scope, activeBoxRoom, activeDoctor, searchQuery]);

  // KPIs del día para el Box
  const boxKpis = useMemo(() => {
    const activeToday = boxTodayAppointments.filter(a => a.status !== 'cancelado');
    const pendingOrConfirmed = activeToday.filter(
      a => a.status === 'pendiente' || a.status === 'confirmado'
    ).length;
    const attended = boxTodayAppointments.filter(a => a.status === 'atendido').length;
    return {
      total: activeToday.length,
      pendingOrConfirmed,
      attended,
    };
  }, [boxTodayAppointments]);

  // Horarios disponibles en el modal
  const modalDayKey = getDayOfWeekKey(modalDate);
  const modalDayOpen = clinicSchedule[modalDayKey]?.isOpen ?? true;
  const modalAllSlots = useMemo(() => {
    if (!modalDayOpen) return [];
    return generateTimeSlotsFromSchedule(clinicSchedule, modalDate);
  }, [clinicSchedule, modalDate, modalDayOpen]);

  const modalBookedSlots = useMemo(() => {
    return appointments
      .filter(
        a =>
          a.date === modalDate &&
          a.dentistName === modalDoctorName &&
          a.status !== 'cancelado'
      )
      .map(a => a.time);
  }, [appointments, modalDate, modalDoctorName]);

  useEffect(() => {
    if (!showNewAppModal) return;
    if (modalAllSlots.length === 0) return;
    if (!modalAllSlots.includes(modalTime) || modalBookedSlots.includes(modalTime)) {
      const firstFree = modalAllSlots.find(s => !modalBookedSlots.includes(s));
      if (firstFree) setModalTime(firstFree);
    }
  }, [showNewAppModal, modalDate, modalDoctorName, modalAllSlots, modalBookedSlots]);

  // Pacientes filtrados dentro del modal
  const filteredModalPatients = useMemo(() => {
    const q = patientFilterText.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        p.dni.toLowerCase().includes(q) ||
        (p.healthInsurance || '').toLowerCase().includes(q)
    );
  }, [patients, patientFilterText]);

  // Selección de Box en la pantalla inicial
  const handleSelectBoxCard = (roomNum: number) => {
    setActiveBoxRoom(roomNum);
    const matchingDoc = activeDentists.find(d => d.roomNumber === roomNum);
    if (matchingDoc) {
      setActiveDoctorId(matchingDoc.id);
    }
  };

  const handleOpenBox = () => {
    const config: SavedBoxConfig = {
      roomNumber: activeBoxRoom,
      doctorId: activeDoctor?.id || activeDoctorId,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignorar
    }
    setIsBoxOpen(true);
    setBoxTab('agenda');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Abrir modal de nuevo turno precompletado
  const openNewAppointmentModal = (preselectedPatientId?: string) => {
    setModalError('');
    setIsNewPatientMode(false);
    setPatientFilterText('');
    setModalPatientId(preselectedPatientId || selectedPatientId || patients[0]?.id || '');
    setNewPatName('');
    setNewPatDni('');
    setNewPatPhone('');
    setNewPatInsurance('Particular');
    setModalRoom(activeBoxRoom);
    setModalDoctorName(activeDoctor?.name || SPECIALTIES_LIST[0].defaultDoctor);
    setModalSpecialty(activeDoctor?.specialty || SPECIALTIES_LIST[0].name);
    setModalDate(showAllDays ? todayStr : filterDate || todayStr);
    setModalNotes('');
    setShowNewAppModal(true);
  };

  // Buscar paciente vinculado a un turno y abrir su Historia Clínica
  const handleOpenPatientRecordFromAppointment = (app: Appointment) => {
    let found = patients.find(p => p.id === app.patientId);
    if (!found && app.dni) {
      const cleanDni = app.dni.replace(/\./g, '').trim();
      found = patients.find(p => p.dni.replace(/\./g, '').trim() === cleanDni);
    }
    if (!found) {
      const normName = app.patientName.trim().toLowerCase();
      found = patients.find(p => p.name.trim().toLowerCase() === normName);
    }
    if (found) {
      onSelectPatient(found.id);
    }
    setBoxTab('historias');
  };

  // Confirmar y guardar turno desde el Box
  const handleCreateAppointmentFromBox = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (!modalDayOpen || modalAllSlots.length === 0) {
      setModalError('El policonsultorio no atiende en la fecha seleccionada. Elige otro día.');
      return;
    }

    if (modalBookedSlots.includes(modalTime)) {
      setModalError(`El horario ${modalTime} hs ya está ocupado para ${modalDoctorName}. Elige otro horario libre.`);
      return;
    }

    let finalPatientId = modalPatientId;
    let finalPatientName = '';
    let finalPatientPhone = '';
    let finalPatientDni = '';

    if (isNewPatientMode) {
      if (!newPatName.trim()) {
        setModalError('Ingresá el nombre completo del paciente.');
        return;
      }
      const newId = `pat-${Date.now()}`;
      const createdPatient: Patient = {
        id: newId,
        name: newPatName.trim(),
        dni: newPatDni.trim() || 'S/D',
        age: 30,
        phone: newPatPhone.trim() || '+54 9 11',
        email: '',
        healthInsurance: newPatInsurance.trim() || 'Particular',
        insuranceNumber: '',
        medicalHistory: 'Registrado desde Box Médico',
        allergies: 'Ninguna conocida',
        odontogramFindings: [],
        notes: `Alta rápida desde Box #${activeBoxRoom} (${activeDoctor?.name || ''})`,
      };
      onAddPatient(createdPatient);
      onSelectPatient(newId);
      finalPatientId = newId;
      finalPatientName = createdPatient.name;
      finalPatientPhone = createdPatient.phone;
      finalPatientDni = createdPatient.dni;
    } else {
      const existing = patients.find(p => p.id === modalPatientId);
      if (!existing) {
        setModalError('Seleccioná un paciente válido o marcá "Paciente Nuevo".');
        return;
      }
      finalPatientId = existing.id;
      finalPatientName = existing.name;
      finalPatientPhone = existing.phone;
      finalPatientDni = existing.dni;
    }

    const newApp: Appointment = {
      id: `app-box-${Date.now()}`,
      patientId: finalPatientId,
      patientName: finalPatientName,
      patientPhone: finalPatientPhone,
      dni: finalPatientDni,
      dentistName: modalDoctorName,
      date: modalDate,
      time: modalTime,
      specialty: modalSpecialty,
      roomNumber: modalRoom,
      status: 'confirmado',
      origin: 'consultorio',
      paymentStatus: 'pendiente',
      feeAmount: getSpecialtyTariff(modalSpecialty).price,
      paidAmount: 0,
      notes: modalNotes.trim() || `Otorgado desde Box #${activeBoxRoom}`,
    };

    onAddAppointment(newApp);
    onTriggerTicket(newApp);
    setShowNewAppModal(false);
    if (!showAllDays && modalDate !== filterDate) {
      setFilterDate(modalDate);
    }
  };

  // Helpers visuales de estado
  const getStatusBadge = (status: AppointmentStatus) => {
    switch (status) {
      case 'confirmado':
        return 'bg-sky-100 text-sky-800 border-sky-200';
      case 'atendido':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'cancelado':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200';
    }
  };

  const getStatusLabel = (status: AppointmentStatus) => {
    switch (status) {
      case 'confirmado':
        return 'Confirmado';
      case 'atendido':
        return 'Atendido';
      case 'cancelado':
        return 'Cancelado';
      default:
        return 'Pendiente';
    }
  };

  // ════════════════════════════════════════════════════════════════
  // VISTA A: SELECCIÓN / APERTURA DE BOX (1 AL 10)
  // ════════════════════════════════════════════════════════════════
  if (!isBoxOpen) {
    const rooms = Array.from({ length: 10 }, (_, idx) => idx + 1);

    return (
      <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 font-sans relative overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-violet-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />

        {/* Header */}
        <header className="px-6 py-6 max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-violet-500/25">
              <DoorOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
                {clinicName}
                <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/40">
                  Box / Room Médico
                </span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Seleccioná tu consultorio (Box 1 al 10) y el profesional en turno
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToMenu}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/90 border border-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú Principal</span>
          </button>
        </header>

        {/* Contenido central */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-4 z-10">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-xs font-bold uppercase tracking-wider mb-3">
              <Stethoscope className="w-3.5 h-3.5" />
              Estación de Atención en Consultorio
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-2">
              ¿Qué Box / Room deseas abrir?
            </h2>
            <p className="text-sm text-slate-400">
              Gestioná la agenda del consultorio, otorgá nuevos turnos al instante y accedé a las historias clínicas completas de los pacientes.
            </p>
          </div>

          {/* Grilla de los 10 Boxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            {rooms.map(roomNum => {
              const roomSpecs = SPECIALTIES_LIST.filter(s => s.defaultRoom === roomNum);
              const roomDocs = activeDentists.filter(d => d.roomNumber === roomNum);
              const todayCount = appointments.filter(
                a =>
                  a.date === todayStr &&
                  a.status !== 'cancelado' &&
                  (a.roomNumber === roomNum ||
                    (!a.roomNumber && roomDocs.some(d => d.name === a.dentistName)))
              ).length;
              const isSelected = activeBoxRoom === roomNum;
              const primaryIcon = roomSpecs[0]?.icon || '🩺';
              const primaryDocName = roomDocs[0]?.name || roomSpecs[0]?.defaultDoctor || 'Disponible';
              const specialtySummary =
                roomSpecs.length > 0
                  ? roomSpecs.map(s => s.name.split('&')[0].split('/')[0].trim()).join(' · ')
                  : 'Multiespecialidad';

              return (
                <button
                  key={roomNum}
                  type="button"
                  onClick={() => handleSelectBoxCard(roomNum)}
                  className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[155px] ${
                    isSelected
                      ? 'bg-violet-600/25 border-violet-400 shadow-xl shadow-violet-950/50 ring-2 ring-violet-400/50 -translate-y-0.5'
                      : 'bg-slate-900/70 border-slate-800 hover:border-violet-500/50 hover:bg-slate-800/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span
                        className={`text-xs font-black px-2.5 py-1 rounded-lg uppercase tracking-wide ${
                          isSelected
                            ? 'bg-violet-500 text-white'
                            : 'bg-slate-800 text-violet-300 border border-slate-700'
                        }`}
                      >
                        Box {roomNum}
                      </span>
                      <span className="text-xl leading-none">{primaryIcon}</span>
                    </div>
                    <p className="text-sm font-bold text-white leading-snug line-clamp-1">
                      {primaryDocName}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 leading-snug line-clamp-2">
                      {specialtySummary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-700/60 text-[11px]">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-teal-400" />
                      Turnos hoy
                    </span>
                    <span
                      className={`font-black px-2 py-0.5 rounded-full ${
                        todayCount > 0
                          ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {todayCount}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Barra de confirmación del médico y apertura */}
          <div className="bg-slate-900/85 border border-slate-700/80 rounded-3xl p-6 max-w-4xl mx-auto backdrop-blur-xl shadow-2xl flex flex-col md:flex-row items-stretch md:items-end justify-between gap-5">
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-violet-300 mb-2">
                Profesional en turno para Box #{activeBoxRoom}
              </label>
              <select
                value={activeDoctor?.id || ''}
                onChange={e => setActiveDoctorId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/30 text-white text-sm font-semibold focus:outline-none cursor-pointer"
              >
                {activeDentists.map(doc => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} — {doc.specialty} (Box habitual #{doc.roomNumber || activeBoxRoom})
                  </option>
                ))}
              </select>
              {activeDoctor && (
                <p className="text-xs text-slate-400 mt-2">
                  Matrícula: <span className="text-slate-200 font-semibold">{activeDoctor.licenseNumber}</span> · Turnos hoy en este Box/Médico:{' '}
                  <span className="text-teal-300 font-bold">{boxKpis.total}</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenBox}
              className="flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-xl shadow-violet-950/50 transition-all hover:scale-[1.02] cursor-pointer whitespace-nowrap"
            >
              <DoorOpen className="w-5 h-5" />
              <span>
                Abrir Box #{activeBoxRoom} · {activeDoctor?.name || 'Médico'}
              </span>
            </button>
          </div>
        </main>

        {/* Footer obligatorio Aura */}
        <footer className="py-5 px-6 border-t border-slate-900 bg-slate-950/80 text-center text-xs text-slate-500 z-10">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>{clinicName} © 2026 · Estación Box / Room Médico</span>
            <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium px-3 py-1 bg-slate-900 rounded-full border border-slate-800">
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              © 2026 Aura. Todos los derechos reservados. Startup Aura por Omar Horacio Adamo.
            </span>
          </div>
        </footer>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════
  // VISTA B: PANEL OPERATIVO DEL BOX / ROOM MÉDICO
  // ════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 font-sans relative">
      {/* Header sticky del Box */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 py-2.5">
            {/* Identificación del Box y Médico */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="px-3 py-1.5 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-200 flex items-center gap-1.5 whitespace-nowrap">
                <DoorOpen className="w-4 h-4" />
                <span className="font-black text-xs tracking-wide">BOX #{activeBoxRoom}</span>
              </div>
              <div className="leading-tight">
                <h1 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5 whitespace-nowrap">
                  <span>{activeDoctor?.name}</span>
                  <span className="hidden sm:inline-block text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200 px-1.5 py-0.5 rounded-full">
                    {activeSpecialtyMeta.icon} {activeSpecialtyMeta.name.split('&')[0].split('/')[0].trim()}
                  </span>
                </h1>
                <p className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                  {activeDoctor?.licenseNumber} ·{' '}
                  <span className="text-teal-700 font-bold">
                    {boxKpis.total} {boxKpis.total === 1 ? 'turno' : 'turnos'} hoy
                  </span>
                </p>
              </div>
            </div>

            {/* Navegación interna de 3 pestañas */}
            <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => { setBoxTab('agenda'); window.scrollTo({ top: 0, behavior: 'auto' }); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  boxTab === 'agenda'
                    ? 'bg-white text-violet-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Agenda & Turnos</span>
                {boxKpis.pendingOrConfirmed > 0 && (
                  <span className="ml-0.5 bg-violet-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full leading-none">
                    {boxKpis.pendingOrConfirmed}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => { setBoxTab('historias'); window.scrollTo({ top: 0, behavior: 'auto' }); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  boxTab === 'historias'
                    ? 'bg-white text-teal-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Historias Clínicas</span>
              </button>

              <button
                type="button"
                onClick={() => { setBoxTab('especialidad'); window.scrollTo({ top: 0, behavior: 'auto' }); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  boxTab === 'especialidad'
                    ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span>Mi Especialidad</span>
              </button>
            </nav>

            {/* Controles derecha */}
            <div className="flex items-center gap-1.5 shrink-0">
              {onSyncNow && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncStatus === 'syncing'}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    syncStatus === 'syncing'
                      ? 'bg-amber-50 border-amber-300 text-amber-800 animate-pulse'
                      : syncStatus === 'error'
                      ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  }`}
                  title="Sincronizar con MySQL Ferozo (DonWeb)"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      syncStatus === 'syncing'
                        ? 'bg-amber-500 animate-ping'
                        : syncStatus === 'error'
                        ? 'bg-rose-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                  <span className="font-mono text-[11px] hidden md:inline">
                    {syncStatus === 'syncing' ? 'Sync...' : 'MySQL'}
                  </span>
                  <RefreshCw className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                </button>
              )}

              <button
                type="button"
                onClick={() => { setIsBoxOpen(false); window.scrollTo({ top: 0, behavior: 'auto' }); }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <DoorOpen className="w-3.5 h-3.5" />
                <span>Cambiar Box</span>
              </button>

              <button
                type="button"
                onClick={onBackToMenu}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Menú</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {/* ───────── TAB 1: AGENDA DEL BOX & DAR TURNOS ───────── */}
        {boxTab === 'agenda' && (
          <div className="space-y-6">
            {/* Tarjetas KPI + Botón Dar Turno */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">Turnos Hoy</p>
                  <p className="text-3xl font-black text-slate-900 mt-1">{boxKpis.total}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Box #{activeBoxRoom}</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center">
                  <Calendar className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">Pend. / Confirmados</p>
                  <p className="text-3xl font-black text-sky-600 mt-1">{boxKpis.pendingOrConfirmed}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">En espera o por llegar</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">Atendidos</p>
                  <p className="text-3xl font-black text-emerald-600 mt-1">{boxKpis.attended}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Completados hoy</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => openNewAppointmentModal()}
                className="bg-gradient-to-br from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-2xl p-5 shadow-lg shadow-violet-200 flex flex-col items-start justify-between text-left transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-2">
                  <Plus className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-extrabold text-base leading-tight">Dar Nuevo Turno</p>
                  <p className="text-xs text-violet-100 mt-0.5">Asignar desde Box #{activeBoxRoom}</p>
                </div>
              </button>
            </div>

            {/* Barra de filtros */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <input
                    type="date"
                    value={filterDate}
                    disabled={showAllDays}
                    onChange={e => {
                      setShowAllDays(false);
                      setFilterDate(e.target.value);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-violet-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (showAllDays) {
                      setShowAllDays(false);
                      setFilterDate(todayStr);
                    } else {
                      setShowAllDays(true);
                    }
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    showAllDays
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {showAllDays ? 'Mostrando Todos los Días' : 'Ver Todos los Días'}
                </button>

                {/* Switch Solo mi Box / Todo el Policonsultorio */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setScope('my_box')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      scope === 'my_box'
                        ? 'bg-white text-violet-700 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Solo mi Box / Médico
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('all_clinic')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      scope === 'all_clinic'
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Todo el Policonsultorio
                  </button>
                </div>
              </div>

              {/* Buscador */}
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Buscar por paciente, DNI o motivo..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Lista de turnos */}
            <div className="space-y-3">
              {filteredAppointments.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 border border-dashed border-slate-300 text-center">
                  <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <h3 className="font-bold text-slate-700 text-base">
                    No hay turnos registrados con estos filtros
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 mb-5">
                    Podés otorgar un turno nuevo desde este Box o cambiar el filtro a "Ver Todos los Días" / "Todo el Policonsultorio".
                  </p>
                  <button
                    type="button"
                    onClick={() => openNewAppointmentModal()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Dar Nuevo Turno</span>
                  </button>
                </div>
              ) : (
                filteredAppointments.map(app => {
                  const matchedPatient =
                    patients.find(p => p.id === app.patientId) ||
                    (app.dni
                      ? patients.find(
                          p => p.dni.replace(/\./g, '') === app.dni?.replace(/\./g, '')
                        )
                      : undefined) ||
                    patients.find(
                      p => p.name.trim().toLowerCase() === app.patientName.trim().toLowerCase()
                    );

                  return (
                    <div
                      key={app.id}
                      className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 hover:border-violet-300 shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start sm:items-center gap-4">
                        <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900 text-white text-center min-w-[82px] shrink-0">
                          <span className="block text-base font-black leading-none">{app.time}</span>
                          <span className="block text-[10px] text-teal-300 font-semibold mt-1">
                            {app.date}
                          </span>
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-extrabold text-slate-900 text-base">
                              {app.patientName}
                            </h4>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadge(
                                app.status
                              )}`}
                            >
                              {getStatusLabel(app.status)}
                            </span>
                            {app.roomNumber && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200">
                                Box #{app.roomNumber}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                            <span>
                              DNI: <strong className="text-slate-700">{app.dni || matchedPatient?.dni || 'S/D'}</strong>
                            </span>
                            {matchedPatient?.healthInsurance && (
                              <span>
                                Obra Social:{' '}
                                <strong className="text-slate-700">{matchedPatient.healthInsurance}</strong>
                              </span>
                            )}
                            <span>
                              Profesional:{' '}
                              <strong className="text-slate-700">{app.dentistName}</strong>
                            </span>
                            <span className="text-teal-700 font-semibold">{app.specialty}</span>
                          </div>

                          {app.notes && (
                            <p className="text-xs text-slate-600 mt-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100 inline-block">
                              {app.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Acciones rápidas */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenPatientRecordFromAppointment(app)}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Ver Historia Clínica</span>
                        </button>

                        {app.status !== 'confirmado' && app.status !== 'atendido' && (
                          <button
                            type="button"
                            onClick={() => onUpdateAppointmentStatus(app.id, 'confirmado')}
                            className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirmar</span>
                          </button>
                        )}

                        {app.status !== 'atendido' && app.status !== 'cancelado' && (
                          <button
                            type="button"
                            onClick={() => onUpdateAppointmentStatus(app.id, 'atendido')}
                            className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Atendido</span>
                          </button>
                        )}

                        {app.status !== 'cancelado' && (
                          <button
                            type="button"
                            onClick={() => onUpdateAppointmentStatus(app.id, 'cancelado')}
                            className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancelar</span>
                          </button>
                        )}

                        <a
                          href={buildWhatsAppUrl(
                            app.patientPhone || matchedPatient?.phone,
                            buildAppointmentWhatsAppText(app, {
                              mode: 'recordatorio_consultorio',
                              clinicAddress,
                            })
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow-xs"
                          title="Enviar recordatorio completo por WhatsApp al paciente"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => onTriggerTicket(app)}
                          className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-bold transition-colors cursor-pointer"
                          title="Ver ticket en pantalla"
                        >
                          <Ticket className="w-3.5 h-3.5" />
                          <span>Ticket</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ───────── TAB 2: HISTORIAS CLÍNICAS ───────── */}
        {boxTab === 'historias' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-teal-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-black">
                  HC
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Historia Clínica Abierta desde Box #{activeBoxRoom}
                  </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    {selectedPatient?.name} · DNI: {selectedPatient?.dni} ({selectedPatient?.healthInsurance})
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openNewAppointmentModal(selectedPatient?.id)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Dar Próximo Turno a este Paciente</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBoxTab('especialidad')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                >
                  <Stethoscope className="w-4 h-4" />
                  <span>Abrir Ficha de Mi Especialidad</span>
                </button>
              </div>
            </div>

            <Patients
              patients={patients}
              selectedPatientId={selectedPatientId}
              onSelectPatient={onSelectPatient}
              onAddPatient={onAddPatient}
              onUpdatePatient={onUpdatePatient}
              onNavigateToOdontogram={pId => {
                onSelectPatient(pId);
                setBoxTab('especialidad');
              }}
              onUpdateOdontogramFindings={onUpdateOdontogramFindings}
              onAddClinicalEvolution={onAddClinicalEvolution}
              onUpdateClinicalEvolution={onUpdateClinicalEvolution}
              onDeleteClinicalEvolution={onDeleteClinicalEvolution}
              conditionColors={conditionColors}
              dentists={dentists}
              defaultSpecialty={activeSpecialtyId}
            />
          </div>
        )}

        {/* ───────── TAB 3: FICHA DE ESPECIALIDAD ───────── */}
        {boxTab === 'especialidad' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold uppercase text-slate-400">Paciente Activo:</span>
                <select
                  value={selectedPatientId}
                  onChange={e => onSelectPatient(e.target.value)}
                  className="px-4 py-2 rounded-xl border border-teal-300 bg-teal-50 text-teal-900 font-bold text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none cursor-pointer"
                >
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} - DNI: {p.dni} ({p.healthInsurance})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => openNewAppointmentModal(selectedPatient?.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>Dar Próximo Turno</span>
              </button>
            </div>

            <SpecialtyRecordHub
              key={`${activeBoxRoom}-${activeSpecialtyId}`}
              patient={selectedPatient}
              onUpdatePatient={onUpdatePatient}
              onUpdateOdontogramFindings={onUpdateOdontogramFindings}
              conditionColors={conditionColors}
              initialSpecialty={activeSpecialtyId}
            />
          </div>
        )}
      </main>

      <Footer />

      {/* ───────── MODAL: DAR TURNO DESDE EL BOX ───────── */}
      {showNewAppModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-200 overflow-hidden my-8">
            <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">
                    Dar Nuevo Turno desde Box #{activeBoxRoom}
                  </h3>
                  <p className="text-xs text-violet-100">
                    Asignación rápida con verificación de disponibilidad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewAppModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAppointmentFromBox} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Toggle Paciente Existente / Nuevo */}
              <div className="flex items-center justify-between gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsNewPatientMode(false)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    !isNewPatientMode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Paciente Existente</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsNewPatientMode(true)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isNewPatientMode
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Paciente Nuevo (Alta Rápida)</span>
                </button>
              </div>

              {!isNewPatientMode ? (
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase text-slate-500">
                    Buscar y seleccionar paciente
                  </label>
                  <input
                    type="text"
                    value={patientFilterText}
                    onChange={e => setPatientFilterText(e.target.value)}
                    placeholder="Filtrar por nombre, DNI u obra social..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                  <select
                    value={modalPatientId}
                    onChange={e => setModalPatientId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  >
                    {filteredModalPatients.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} — DNI: {p.dni} ({p.healthInsurance})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-teal-50/70 p-4 rounded-2xl border border-teal-200">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-teal-800 mb-1">
                      Nombre Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={newPatName}
                      onChange={e => setNewPatName(e.target.value)}
                      placeholder="Ej: Laura Fernández"
                      className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-teal-800 mb-1">
                      DNI
                    </label>
                    <input
                      type="text"
                      value={newPatDni}
                      onChange={e => setNewPatDni(e.target.value)}
                      placeholder="Ej: 36.540.123"
                      className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-teal-800 mb-1">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={newPatPhone}
                      onChange={e => setNewPatPhone(e.target.value)}
                      placeholder="Ej: +54 9 11 5555-1234"
                      className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-teal-800 mb-1">
                      Obra Social / Prepaga
                    </label>
                    <input
                      type="text"
                      value={newPatInsurance}
                      onChange={e => setNewPatInsurance(e.target.value)}
                      placeholder="Ej: OSDE / Swiss / Particular"
                      className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Especialidad / Profesional / Box */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Especialidad
                  </label>
                  <select
                    value={modalSpecialty}
                    onChange={e => {
                      const nextSpecName = e.target.value;
                      setModalSpecialty(nextSpecName);
                      const specMeta = SPECIALTIES_LIST.find(s => s.name === nextSpecName);
                      if (specMeta) {
                        setModalRoom(specMeta.defaultRoom);
                        const matchDoc = activeDentists.find(
                          d =>
                            d.name === specMeta.defaultDoctor ||
                            d.specialty.toLowerCase().includes(specMeta.name.toLowerCase())
                        );
                        if (matchDoc) setModalDoctorName(matchDoc.name);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  >
                    {SPECIALTIES_LIST.map(s => (
                      <option key={s.id} value={s.name}>
                        {s.icon} {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Profesional
                  </label>
                  <select
                    value={modalDoctorName}
                    onChange={e => setModalDoctorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  >
                    {activeDentists.map(d => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Consultorio / Box
                  </label>
                  <select
                    value={modalRoom}
                    onChange={e => setModalRoom(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  >
                    {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
                      <option key={n} value={n}>
                        Box #{n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Fecha y grilla de horarios */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold uppercase text-slate-500">
                    Fecha y Horario Disponible
                  </label>
                  <input
                    type="date"
                    required
                    value={modalDate}
                    onChange={e => setModalDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                </div>

                {!modalDayOpen || modalAllSlots.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>El policonsultorio permanece cerrado el día seleccionado. Elegí otra fecha.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-44 overflow-y-auto p-2 bg-slate-50 rounded-2xl border border-slate-200">
                    {modalAllSlots.map(slot => {
                      const isBooked = modalBookedSlots.includes(slot);
                      const isSelected = modalTime === slot && !isBooked;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setModalTime(slot)}
                          className={`py-2 px-1 rounded-xl text-xs font-bold border transition-all ${
                            isBooked
                              ? 'bg-rose-50 text-rose-400 border-rose-200 line-through cursor-not-allowed'
                              : isSelected
                              ? 'bg-violet-600 text-white border-violet-600 shadow-sm cursor-pointer'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-violet-400 cursor-pointer'
                          }`}
                          title={isBooked ? 'Horario ya reservado' : 'Horario disponible'}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Notas */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Motivo de consulta / Notas
                </label>
                <input
                  type="text"
                  value={modalNotes}
                  onChange={e => setModalNotes(e.target.value)}
                  placeholder="Ej: Control evolutivo en 15 días, interconsulta cardiológica..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>

              {modalError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewAppModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold shadow-md shadow-violet-200 cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar y Dar Turno</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
