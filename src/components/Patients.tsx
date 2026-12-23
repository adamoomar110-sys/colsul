import React, { useEffect, useMemo, useState } from 'react';
import {
  Patient,
  DentalXRay,
  HealthDeclaration,
  ClinicalEvolution,
  ToothFinding,
  ConditionType,
  Dentist,
  MedicalSpecialty,
  MedicalStudyType,
} from '../types';
import { SPECIALTIES_LIST } from '../data/specialtiesData';
import { SpecialtyRecordHub } from './specialties/SpecialtyRecordHub';
import { formatDateAR } from '../utils/whatsapp';
import {
  Users,
  UserPlus,
  Search,
  ShieldAlert,
  Phone,
  FileText,
  Activity,
  ChevronRight,
  Stethoscope,
  Camera,
  Image,
  Plus,
  Upload,
  ClipboardList,
  Printer,
  Calendar,
  FilePlus,
  Trash2,
  Edit3,
  HeartPulse,
  Droplets,
  AlertCircle,
  Pill,
  FileCheck2,
  X,
} from 'lucide-react';

interface PatientsProps {
  patients: Patient[];
  selectedPatientId: string;
  onSelectPatient: (patientId: string) => void;
  onAddPatient: (newPatient: Patient) => void;
  onUpdatePatient?: (updatedPatient: Patient) => void;
  onNavigateToOdontogram: (patientId: string) => void;
  onUpdateOdontogramFindings: (patientId: string, newFindings: ToothFinding[]) => void;
  onAddClinicalEvolution: (patientId: string, newEvolution: ClinicalEvolution) => void;
  onUpdateClinicalEvolution?: (patientId: string, updatedEvolution: ClinicalEvolution) => void;
  onDeleteClinicalEvolution?: (patientId: string, evolutionId: string) => void;
  conditionColors?: Record<ConditionType, string>;
  dentists?: Dentist[];
  defaultSpecialty?: MedicalSpecialty;
}

const STUDY_TYPE_OPTIONS: { value: MedicalStudyType; label: string; icon: string }[] = [
  { value: 'laboratorio', label: 'Laboratorio / Análisis Clínico', icon: '🧪' },
  { value: 'ecg', label: 'Electrocardiograma (ECG)', icon: '❤️' },
  { value: 'radiografia', label: 'Radiografía General', icon: '🩻' },
  { value: 'ecografia', label: 'Ecografía', icon: '📡' },
  { value: 'tomografia', label: 'Tomografía (TAC / CBCT)', icon: '🖥️' },
  { value: 'resonancia', label: 'Resonancia Magnética (RMN)', icon: '🧲' },
  { value: 'espirometria', label: 'Espirometría', icon: '🫁' },
  { value: 'audiometria', label: 'Audiometría', icon: '👂' },
  { value: 'oftalmologia', label: 'Fondo de Ojo / Estudio Visual', icon: '👁️' },
  { value: 'ginecologia', label: 'PAP / Colposcopía / Mamografía', icon: '🌸' },
  { value: 'panoramica', label: 'Panorámica Dental', icon: '🦷' },
  { value: 'periapical', label: 'Periapical Dental', icon: '🦷' },
  { value: 'oclusal', label: 'Oclusal Dental', icon: '🦷' },
  { value: 'otro', label: 'Otro Estudio / Informe', icon: '📄' },
];

const BLOOD_TYPES = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const normalizeStr = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

const resolveSpecialtyMeta = (specValue?: string) => {
  if (!specValue) return SPECIALTIES_LIST.find(s => s.id === 'clinica_medica') || SPECIALTIES_LIST[0];
  const n = normalizeStr(specValue);
  return (
    SPECIALTIES_LIST.find(s => normalizeStr(s.id) === n || normalizeStr(s.name) === n) ||
    SPECIALTIES_LIST.find(s => {
      const base = normalizeStr(s.name.split('&')[0].split('/')[0]);
      return n.includes(base) || base.includes(n) || n.includes(normalizeStr(s.id));
    }) ||
    SPECIALTIES_LIST.find(s => s.id === 'clinica_medica') ||
    SPECIALTIES_LIST[0]
  );
};

const getStudyMeta = (type: string) =>
  STUDY_TYPE_OPTIONS.find(o => o.value === type) || STUDY_TYPE_OPTIONS[STUDY_TYPE_OPTIONS.length - 1];

const hasMeaningfulAllergy = (allergies?: string) => {
  if (!allergies) return false;
  const n = normalizeStr(allergies);
  return (
    n.length > 0 &&
    !n.includes('ninguna') &&
    !n.includes('sin alergia') &&
    !n.includes('no refiere') &&
    !n.includes('no registra') &&
    n !== 'no' &&
    n !== '-'
  );
};

const buildSpecialtySummary = (patient: Patient, specId: MedicalSpecialty): { summary: string; lastUpdated?: string } | null => {
  if (specId === 'odontologia') {
    const count = patient.odontogramFindings?.length || 0;
    if (count === 0) return null;
    return { summary: `${count} hallazgo${count === 1 ? '' : 's'} en odontograma` };
  }
  const sd = patient.specialtiesData;
  if (!sd) return null;

  switch (specId) {
    case 'cardiologia':
      return sd.cardiologia
        ? { summary: `PA ${sd.cardiologia.systolicBP}/${sd.cardiologia.diastolicBP} · FC ${sd.cardiologia.heartRate} lpm`, lastUpdated: sd.cardiologia.lastUpdated }
        : null;
    case 'oftalmologia':
      return sd.oftalmologia
        ? { summary: `AV OD ${sd.oftalmologia.visualAcuityRight} / OI ${sd.oftalmologia.visualAcuityLeft}`, lastUpdated: sd.oftalmologia.lastUpdated }
        : null;
    case 'clinica_medica':
      return sd.clinica_medica
        ? { summary: `TA ${sd.clinica_medica.systolicBP}/${sd.clinica_medica.diastolicBP} · SatO₂ ${sd.clinica_medica.spo2Percent}%`, lastUpdated: sd.clinica_medica.lastUpdated }
        : null;
    case 'pediatria':
      return sd.pediatria
        ? { summary: `Peso ${sd.pediatria.weightKg} kg · Talla ${sd.pediatria.heightCm} cm`, lastUpdated: sd.pediatria.lastUpdated }
        : null;
    case 'traumatologia':
      return sd.traumatologia
        ? { summary: `${sd.traumatologia.affectedJoint} (${sd.traumatologia.injuryType}) · EVA ${sd.traumatologia.painScaleEVA}/10`, lastUpdated: sd.traumatologia.lastUpdated }
        : null;
    case 'dermatologia':
      return sd.dermatologia
        ? { summary: `Fototipo ${sd.dermatologia.fitzpatrickPhototype} · ${sd.dermatologia.lesionLocation}`, lastUpdated: sd.dermatologia.lastUpdated }
        : null;
    case 'ginecologia':
      return sd.ginecologia
        ? {
            summary: sd.ginecologia.gestationalWeeks
              ? `Gestación ${sd.ginecologia.gestationalWeeks} sem · G${sd.ginecologia.gravidity} P${sd.ginecologia.parity}`
              : `G${sd.ginecologia.gravidity} P${sd.ginecologia.parity} · PAP ${sd.ginecologia.papDate ? formatDateAR(sd.ginecologia.papDate) : 'pend.'}`,
            lastUpdated: sd.ginecologia.lastUpdated,
          }
        : null;
    case 'nutricion':
      return sd.nutricion
        ? { summary: `IMC ${sd.nutricion.bmi} · Peso ${sd.nutricion.weightKg} kg`, lastUpdated: sd.nutricion.lastUpdated }
        : null;
    case 'kinesiologia':
      return sd.kinesiologia
        ? { summary: `${sd.kinesiologia.sessionCountCompleted}/${sd.kinesiologia.sessionCountTotal} sesiones · EVA ${sd.kinesiologia.painScaleEVA}/10`, lastUpdated: sd.kinesiologia.lastUpdated }
        : null;
    case 'otorrinolaringologia':
      return sd.otorrinolaringologia
        ? { summary: `Dx: ${sd.otorrinolaringologia.hearingLossDiagnosis.replace(/_/g, ' ')}`, lastUpdated: sd.otorrinolaringologia.lastUpdated }
        : null;
    case 'neumonologia':
      return sd.neumonologia
        ? { summary: `FEV1/FVC ${sd.neumonologia.fev1FvcRatio}% · SatO₂ ${sd.neumonologia.spo2Rest}%`, lastUpdated: sd.neumonologia.lastUpdated }
        : null;
    case 'neurologia':
      return sd.neurologia
        ? { summary: `Glasgow ${sd.neurologia.glasgowTotal}/15 · Fuerza ${sd.neurologia.motorStrengthMRC}/5`, lastUpdated: sd.neurologia.lastUpdated }
        : null;
    case 'psicologia':
      return sd.psicologia
        ? { summary: `GAD-7: ${sd.psicologia.anxietyScoreGAD7 ?? '-'} · PHQ-9: ${sd.psicologia.depressionScorePHQ9 ?? '-'}`, lastUpdated: sd.psicologia.lastUpdated }
        : null;
    case 'urologia':
      return sd.urologia
        ? { summary: `IPSS ${sd.urologia.ipssScore} · PSA ${sd.urologia.totalPsaNgMl ?? '-'} ng/mL`, lastUpdated: sd.urologia.lastUpdated }
        : null;
    default:
      return null;
  }
};

export const Patients: React.FC<PatientsProps> = ({
  patients,
  selectedPatientId,
  onSelectPatient,
  onAddPatient,
  onUpdatePatient,
  onUpdateOdontogramFindings,
  onAddClinicalEvolution,
  onUpdateClinicalEvolution,
  onDeleteClinicalEvolution,
  conditionColors,
  dentists = [],
  defaultSpecialty,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showModal, setShowModal] = useState<boolean>(false);
  const [showEditPatientModal, setShowEditPatientModal] = useState<boolean>(false);
  const [showXRayModal, setShowXRayModal] = useState<boolean>(false);
  const [showHealthModal, setShowHealthModal] = useState<boolean>(false);
  const [showEvolutionModal, setShowEvolutionModal] = useState<boolean>(false);
  const [activeXRayLightbox, setActiveXRayLightbox] = useState<DentalXRay | null>(null);

  // Subtabs multiespecialidad equilibrados
  const [activePatientSubTab, setActivePatientSubTab] = useState<'ficha' | 'evoluciones' | 'especialidades' | 'estudios'>('ficha');
  const [selectedSpecialtyForHub, setSelectedSpecialtyForHub] = useState<MedicalSpecialty>(defaultSpecialty || 'clinica_medica');
  const [evoSpecialtyFilter, setEvoSpecialtyFilter] = useState<string>('todas');
  const [studyTypeFilter, setStudyTypeFilter] = useState<string>('todos');

  useEffect(() => {
    if (defaultSpecialty) setSelectedSpecialtyForHub(defaultSpecialty);
  }, [defaultSpecialty]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        p.dni.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        (p.healthInsurance || '').toLowerCase().includes(q)
    );
  }, [patients, searchQuery]);

  const selectedPatient = patients.find(p => p.id === selectedPatientId) || patients[0];

  // Especialidades con historia cargada para el paciente actual
  const activeSpecialtiesSummary = useMemo(() => {
    if (!selectedPatient) return [];
    const results: Array<{
      meta: (typeof SPECIALTIES_LIST)[number];
      summary: string;
      lastUpdated?: string;
      evoCount: number;
    }> = [];

    for (const spec of SPECIALTIES_LIST) {
      const info = buildSpecialtySummary(selectedPatient, spec.id);
      const evoCount = (selectedPatient.evolutions || []).filter(e => {
        if (e.specialty) return resolveSpecialtyMeta(e.specialty).id === spec.id;
        return Boolean(e.toothNumber) && spec.id === 'odontologia';
      }).length;

      if (info || evoCount > 0) {
        results.push({
          meta: spec,
          summary: info?.summary || `${evoCount} evolución${evoCount === 1 ? '' : 'es'} registrada${evoCount === 1 ? '' : 's'}`,
          lastUpdated: info?.lastUpdated,
          evoCount,
        });
      }
    }
    return results;
  }, [selectedPatient]);

  // Evoluciones filtradas por especialidad
  const filteredEvolutions = useMemo(() => {
    const list = selectedPatient?.evolutions || [];
    if (evoSpecialtyFilter === 'todas') return list;
    return list.filter(e => {
      const meta = e.specialty
        ? resolveSpecialtyMeta(e.specialty)
        : e.toothNumber
        ? SPECIALTIES_LIST.find(s => s.id === 'odontologia')!
        : resolveSpecialtyMeta(dentists.find(d => d.name === e.dentistName)?.specialty);
      return meta.id === evoSpecialtyFilter;
    });
  }, [selectedPatient, evoSpecialtyFilter, dentists]);

  // Estudios filtrados por tipo
  const filteredStudies = useMemo(() => {
    const list = selectedPatient?.xrays || [];
    if (studyTypeFilter === 'todos') return list;
    return list.filter(st => st.type === studyTypeFilter);
  }, [selectedPatient, studyTypeFilter]);

  // ── Estado Form Alta Nuevo Paciente ──
  const [name, setName] = useState<string>('');
  const [dni, setDni] = useState<string>('');
  const [age, setAge] = useState<number>(30);
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [healthInsurance, setHealthInsurance] = useState<string>('Particular');
  const [insuranceNumber, setInsuranceNumber] = useState<string>('');
  const [medicalHistory, setMedicalHistory] = useState<string>('');
  const [allergies, setAllergies] = useState<string>('Ninguna conocida');
  const [bloodType, setBloodType] = useState<string>('');
  const [sex, setSex] = useState<string>('');
  const [birthDate, setBirthDate] = useState<string>('');
  const [emergencyContact, setEmergencyContact] = useState<string>('');
  const [familyHistory, setFamilyHistory] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // ── Estado Form Editar Paciente ──
  const [editName, setEditName] = useState<string>('');
  const [editDni, setEditDni] = useState<string>('');
  const [editAge, setEditAge] = useState<number>(30);
  const [editPhone, setEditPhone] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string>('');
  const [editInsurance, setEditInsurance] = useState<string>('');
  const [editInsuranceNumber, setEditInsuranceNumber] = useState<string>('');
  const [editMedicalHistory, setEditMedicalHistory] = useState<string>('');
  const [editAllergies, setEditAllergies] = useState<string>('');
  const [editBloodType, setEditBloodType] = useState<string>('');
  const [editSex, setEditSex] = useState<string>('');
  const [editBirthDate, setEditBirthDate] = useState<string>('');
  const [editEmergencyContact, setEditEmergencyContact] = useState<string>('');
  const [editFamilyHistory, setEditFamilyHistory] = useState<string>('');

  // ── Estado Form Nuevo Estudio Diagnóstico ──
  const [xrayTitle, setXRayTitle] = useState<string>('');
  const [xrayType, setXRayType] = useState<MedicalStudyType>('laboratorio');
  const [xraySpecialty, setXRaySpecialty] = useState<string>(defaultSpecialty || 'clinica_medica');
  const [xrayDate, setXRayDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [xrayImage, setXRayImage] = useState<string>('');
  const [xrayNotes, setXRayNotes] = useState<string>('');

  // ── Estado Form Nueva / Edición Consulta & Evolución Multiespecialidad ──
  const [editingEvolutionId, setEditingEvolutionId] = useState<string | null>(null);
  const [evoDate, setEvoDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [evoDentist, setEvoDentist] = useState<string>(dentists[0]?.name || 'Dr. Guillermo Navarro');
  const [evoSpecialty, setEvoSpecialty] = useState<MedicalSpecialty>(defaultSpecialty || 'clinica_medica');
  const [evoReason, setEvoReason] = useState<string>('');
  const [evoDiagnosis, setEvoDiagnosis] = useState<string>('');
  const [evoBP, setEvoBP] = useState<string>('');
  const [evoHR, setEvoHR] = useState<string>('');
  const [evoTemp, setEvoTemp] = useState<string>('');
  const [evoSpo2, setEvoSpo2] = useState<string>('');
  const [evoWeight, setEvoWeight] = useState<string>('');
  const [evoTooth, setEvoTooth] = useState<string>('');
  const [evoTreatment, setEvoTreatment] = useState<string>('');
  const [evoPrescription, setEvoPrescription] = useState<string>('');
  const [evoNextControl, setEvoNextControl] = useState<string>('');
  const [evoNotes, setEvoNotes] = useState<string>('');

  // ── Estado Form Planilla de Salud (Anamnesis) ──
  const [hypertension, setHypertension] = useState<boolean>(false);
  const [diabetes, setDiabetes] = useState<boolean>(false);
  const [cardiacDisease, setCardiacDisease] = useState<boolean>(false);
  const [anticoagulants, setAnticoagulants] = useState<boolean>(false);
  const [respiratoryDisease, setRespiratoryDisease] = useState<boolean>(false);
  const [hepatitis, setHepatitis] = useState<boolean>(false);
  const [epilepsy, setEpilepsy] = useState<boolean>(false);
  const [activeInfection, setActiveInfection] = useState<boolean>(false);
  const [fever, setFever] = useState<boolean>(false);
  const [pregnantOrLactating, setPregnantOrLactating] = useState<boolean>(false);
  const [localAnesthesiaAllergy, setLocalAnesthesiaAllergy] = useState<boolean>(false);
  const [currentMedication, setCurrentMedication] = useState<string>('');
  const [recentSurgeries, setRecentSurgeries] = useState<string>('');
  const [declFamilyHistory, setDeclFamilyHistory] = useState<string>('');
  const [smokingHabit, setSmokingHabit] = useState<'no' | 'ex_fumador' | 'activo' | ''>('');
  const [alcoholHabit, setAlcoholHabit] = useState<'no' | 'ocasional' | 'frecuente' | ''>('');
  const [physicalActivity, setPhysicalActivity] = useState<'sedentario' | 'moderada' | 'regular' | ''>('');
  const [customConditions, setCustomConditions] = useState<string[]>([]);
  const [newCustomInput, setNewCustomInput] = useState<string>('');

  const handleOpenCreateEvolution = () => {
    setEditingEvolutionId(null);
    setEvoDate(new Date().toISOString().split('T')[0]);
    const initialSpec = defaultSpecialty || 'clinica_medica';
    setEvoSpecialty(initialSpec);
    const matchingDoc = dentists.find(d => resolveSpecialtyMeta(d.specialty).id === initialSpec);
    setEvoDentist(matchingDoc?.name || dentists[0]?.name || 'Dr. Guillermo Navarro');
    setEvoReason('');
    setEvoDiagnosis('');
    setEvoBP('');
    setEvoHR('');
    setEvoTemp('');
    setEvoSpo2('');
    setEvoWeight('');
    setEvoTooth('');
    setEvoTreatment('');
    setEvoPrescription('');
    setEvoNextControl('');
    setEvoNotes('');
    setShowEvolutionModal(true);
  };

  const handleOpenEditEvolution = (evo: ClinicalEvolution) => {
    setEditingEvolutionId(evo.id);
    setEvoDate(evo.date);
    setEvoDentist(evo.dentistName);
    const inferredSpec = evo.specialty
      ? resolveSpecialtyMeta(evo.specialty).id
      : evo.toothNumber
      ? 'odontologia'
      : resolveSpecialtyMeta(dentists.find(d => d.name === evo.dentistName)?.specialty).id;
    setEvoSpecialty(inferredSpec);
    setEvoReason(evo.reason || '');
    setEvoDiagnosis(evo.diagnosis || '');
    setEvoBP(evo.vitals?.bloodPressure || '');
    setEvoHR(evo.vitals?.heartRate || '');
    setEvoTemp(evo.vitals?.temperature || '');
    setEvoSpo2(evo.vitals?.spo2 || '');
    setEvoWeight(evo.vitals?.weightKg || '');
    setEvoTooth(evo.toothNumber ? String(evo.toothNumber) : '');
    setEvoTreatment(evo.treatment);
    setEvoPrescription(evo.prescription || '');
    setEvoNextControl(evo.nextControl || '');
    setEvoNotes(evo.notes || '');
    setShowEvolutionModal(true);
  };

  const handleSaveEvolution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !evoTreatment.trim()) return;

    const hasVitals = evoBP.trim() || evoHR.trim() || evoTemp.trim() || evoSpo2.trim() || evoWeight.trim();
    const specMeta = SPECIALTIES_LIST.find(s => s.id === evoSpecialty);

    const payload: ClinicalEvolution = {
      id: editingEvolutionId || `evo-${Date.now()}`,
      date: evoDate || new Date().toISOString().split('T')[0],
      dentistName: evoDentist || dentists[0]?.name || 'Dr. Guillermo Navarro',
      specialty: specMeta?.name || evoSpecialty,
      reason: evoReason.trim() || undefined,
      diagnosis: evoDiagnosis.trim() || undefined,
      vitals: hasVitals
        ? {
            bloodPressure: evoBP.trim() || undefined,
            heartRate: evoHR.trim() || undefined,
            temperature: evoTemp.trim() || undefined,
            spo2: evoSpo2.trim() || undefined,
            weightKg: evoWeight.trim() || undefined,
          }
        : undefined,
      toothNumber: evoSpecialty === 'odontologia' && evoTooth ? Number(evoTooth) : undefined,
      treatment: evoTreatment.trim(),
      prescription: evoPrescription.trim() || undefined,
      nextControl: evoNextControl.trim() || undefined,
      notes: evoNotes.trim() || undefined,
    };

    if (editingEvolutionId) {
      if (onUpdateClinicalEvolution) {
        onUpdateClinicalEvolution(selectedPatient.id, payload);
      }
    } else {
      onAddClinicalEvolution(selectedPatient.id, payload);
    }

    setShowEvolutionModal(false);
    setEditingEvolutionId(null);
    setActivePatientSubTab('evoluciones');
  };

  const openEditPatientModal = () => {
    if (!selectedPatient) return;
    setEditName(selectedPatient.name || '');
    setEditDni(selectedPatient.dni || '');
    setEditAge(selectedPatient.age || 30);
    setEditPhone(selectedPatient.phone || '');
    setEditEmail(selectedPatient.email || '');
    setEditPhotoUrl(selectedPatient.photoUrl || '');
    setEditInsurance(selectedPatient.healthInsurance || 'Particular');
    setEditInsuranceNumber(selectedPatient.insuranceNumber || '');
    setEditMedicalHistory(selectedPatient.medicalHistory || '');
    setEditAllergies(selectedPatient.allergies || '');
    setEditBloodType(selectedPatient.healthDeclaration?.bloodType || '');
    setEditSex(selectedPatient.healthDeclaration?.sex || '');
    setEditBirthDate(selectedPatient.healthDeclaration?.birthDate || '');
    setEditEmergencyContact(selectedPatient.healthDeclaration?.emergencyContact || '');
    setEditFamilyHistory(selectedPatient.healthDeclaration?.familyHistory || '');
    setShowEditPatientModal(true);
  };

  const handleSaveEditPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !editName.trim() || !editDni.trim()) return;

    const existingDecl = selectedPatient.healthDeclaration;
    const updatedDecl: HealthDeclaration = {
      date: existingDecl?.date || new Date().toISOString().split('T')[0],
      hypertension: existingDecl?.hypertension || false,
      diabetes: existingDecl?.diabetes || false,
      cardiacDisease: existingDecl?.cardiacDisease || false,
      anticoagulants: existingDecl?.anticoagulants || false,
      respiratoryDisease: existingDecl?.respiratoryDisease || false,
      hepatitis: existingDecl?.hepatitis || false,
      epilepsy: existingDecl?.epilepsy || false,
      customConditions: existingDecl?.customConditions || [],
      activeInfection: existingDecl?.activeInfection || false,
      fever: existingDecl?.fever || false,
      pregnantOrLactating: existingDecl?.pregnantOrLactating || false,
      localAnesthesiaAllergy: existingDecl?.localAnesthesiaAllergy || false,
      currentMedication: existingDecl?.currentMedication || '',
      recentSurgeries: existingDecl?.recentSurgeries || '',
      smokingHabit: existingDecl?.smokingHabit || '',
      alcoholHabit: existingDecl?.alcoholHabit || '',
      physicalActivity: existingDecl?.physicalActivity || '',
      bloodType: editBloodType || undefined,
      sex: editSex || undefined,
      birthDate: editBirthDate || undefined,
      emergencyContact: editEmergencyContact.trim() || undefined,
      familyHistory: editFamilyHistory.trim() || undefined,
    };

    const updatedPatient: Patient = {
      ...selectedPatient,
      name: editName.trim(),
      dni: editDni.trim(),
      age: Number(editAge) || selectedPatient.age,
      phone: editPhone.trim(),
      email: editEmail.trim(),
      photoUrl: editPhotoUrl.trim() || undefined,
      healthInsurance: editInsurance.trim() || 'Particular',
      insuranceNumber: editInsuranceNumber.trim(),
      medicalHistory: editMedicalHistory.trim(),
      allergies: editAllergies.trim() || 'Ninguna conocida',
      healthDeclaration: updatedDecl,
    };

    if (onUpdatePatient) onUpdatePatient(updatedPatient);
    setShowEditPatientModal(false);
  };

  const openHealthModal = () => {
    const hd = selectedPatient?.healthDeclaration;
    setHypertension(hd?.hypertension || false);
    setDiabetes(hd?.diabetes || false);
    setCardiacDisease(hd?.cardiacDisease || false);
    setAnticoagulants(hd?.anticoagulants || false);
    setRespiratoryDisease(hd?.respiratoryDisease || false);
    setHepatitis(hd?.hepatitis || false);
    setEpilepsy(hd?.epilepsy || false);
    setCustomConditions(hd?.customConditions || []);
    setActiveInfection(hd?.activeInfection || false);
    setFever(hd?.fever || false);
    setPregnantOrLactating(hd?.pregnantOrLactating || false);
    setLocalAnesthesiaAllergy(hd?.localAnesthesiaAllergy || false);
    setCurrentMedication(hd?.currentMedication || '');
    setRecentSurgeries(hd?.recentSurgeries || '');
    setDeclFamilyHistory(hd?.familyHistory || '');
    setSmokingHabit(hd?.smokingHabit || '');
    setAlcoholHabit(hd?.alcoholHabit || '');
    setPhysicalActivity(hd?.physicalActivity || '');
    setNewCustomInput('');
    setShowHealthModal(true);
  };

  const handleSaveHealthDeclaration = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;

    const existing = selectedPatient.healthDeclaration;
    const updatedDecl: HealthDeclaration = {
      date: new Date().toISOString().split('T')[0],
      hypertension,
      diabetes,
      cardiacDisease,
      anticoagulants,
      respiratoryDisease,
      hepatitis,
      epilepsy,
      customConditions,
      activeInfection,
      fever,
      pregnantOrLactating,
      localAnesthesiaAllergy,
      currentMedication,
      recentSurgeries,
      bloodType: existing?.bloodType,
      sex: existing?.sex,
      birthDate: existing?.birthDate,
      emergencyContact: existing?.emergencyContact,
      familyHistory: declFamilyHistory.trim() || undefined,
      smokingHabit: smokingHabit || undefined,
      alcoholHabit: alcoholHabit || undefined,
      physicalActivity: physicalActivity || undefined,
    };

    const updatedPatient: Patient = {
      ...selectedPatient,
      healthDeclaration: updatedDecl,
    };

    if (onUpdatePatient) onUpdatePatient(updatedPatient);
    setShowHealthModal(false);
  };

  const handleAddCustomCondition = () => {
    if (!newCustomInput.trim()) return;
    const val = newCustomInput.trim();
    if (!customConditions.includes(val)) {
      setCustomConditions(prev => [...prev, val]);
    }
    setNewCustomInput('');
  };

  const handleCreatePatient = (e: React.FormEvent) => {
    e.preventDefault();
    const hasInitialDecl = bloodType || sex || birthDate || emergencyContact.trim() || familyHistory.trim();
    const newP: Patient = {
      id: 'p-' + Date.now(),
      name: name.trim(),
      dni: dni.trim(),
      age: Number(age) || 30,
      phone: phone.trim(),
      email: email.trim(),
      photoUrl: photoUrl.trim() || undefined,
      healthInsurance: healthInsurance.trim() || 'Particular',
      insuranceNumber: insuranceNumber.trim(),
      medicalHistory: medicalHistory.trim(),
      allergies: allergies.trim() || 'Ninguna conocida',
      notes: notes.trim(),
      odontogramFindings: [],
      xrays: [],
      evolutions: [],
      healthDeclaration: hasInitialDecl
        ? {
            date: new Date().toISOString().split('T')[0],
            hypertension: false,
            diabetes: false,
            cardiacDisease: false,
            anticoagulants: false,
            respiratoryDisease: false,
            hepatitis: false,
            epilepsy: false,
            activeInfection: false,
            fever: false,
            pregnantOrLactating: false,
            localAnesthesiaAllergy: false,
            currentMedication: '',
            recentSurgeries: '',
            bloodType: bloodType || undefined,
            sex: sex || undefined,
            birthDate: birthDate || undefined,
            emergencyContact: emergencyContact.trim() || undefined,
            familyHistory: familyHistory.trim() || undefined,
          }
        : undefined,
    };

    onAddPatient(newP);
    onSelectPatient(newP.id);
    setShowModal(false);
    setName('');
    setDni('');
    setPhone('');
    setEmail('');
    setPhotoUrl('');
    setInsuranceNumber('');
    setMedicalHistory('');
    setAllergies('Ninguna conocida');
    setBloodType('');
    setSex('');
    setBirthDate('');
    setEmergencyContact('');
    setFamilyHistory('');
    setNotes('');
  };

  const handleImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddStudy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !xrayTitle.trim() || !xrayImage.trim()) return;

    const specMeta = SPECIALTIES_LIST.find(s => s.id === xraySpecialty);
    const newStudy: DentalXRay = {
      id: 'st-' + Date.now(),
      date: xrayDate,
      title: xrayTitle.trim(),
      type: xrayType,
      specialty: specMeta?.name || xraySpecialty,
      imageUrl: xrayImage.trim(),
      notes: xrayNotes.trim() || undefined,
    };

    const updatedStudies = [newStudy, ...(selectedPatient.xrays || [])];
    if (onUpdatePatient) {
      onUpdatePatient({
        ...selectedPatient,
        xrays: updatedStudies,
      });
    }

    setShowXRayModal(false);
    setXRayTitle('');
    setXRayImage('');
    setXRayNotes('');
    setActivePatientSubTab('estudios');
  };

  const handleDeleteStudy = (studyId: string) => {
    if (!selectedPatient || !onUpdatePatient) return;
    const updatedStudies = (selectedPatient.xrays || []).filter(s => s.id !== studyId);
    onUpdatePatient({
      ...selectedPatient,
      xrays: updatedStudies,
    });
  };

  const openSpecialtyFromSummary = (specId: MedicalSpecialty) => {
    setSelectedSpecialtyForHub(specId);
    setActivePatientSubTab('especialidades');
  };

  const decl = selectedPatient?.healthDeclaration;
  const alertAllergy = hasMeaningfulAllergy(selectedPatient?.allergies);

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header del Módulo */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-7 h-7 text-teal-600" />
            <span>Historia Clínica Electrónica Multiespecialidad</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Historial médico unificado de las 15 especialidades: datos filiatorios, anamnesis, signos vitales, evoluciones clínicas y estudios diagnósticos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-md hover:shadow-lg transition flex items-center gap-2 text-sm cursor-pointer"
        >
          <UserPlus className="w-5 h-5" />
          <span>Registrar Nuevo Paciente</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna Izquierda: Lista de Pacientes */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex flex-col min-h-[650px] lg:col-span-1">
          <div className="relative mb-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Buscar por Nombre, DNI, Teléfono o Prepaga..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[640px]">
            {filteredPatients.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">
                No se encontraron pacientes registrados.
              </p>
            ) : (
              filteredPatients.map(p => {
                const isSelected = p.id === selectedPatient?.id;
                const pAllergy = hasMeaningfulAllergy(p.allergies);
                return (
                  <div
                    key={p.id}
                    onClick={() => onSelectPatient(p.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/70 shadow-sm ring-1 ring-teal-400'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      {p.photoUrl ? (
                        <img
                          src={p.photoUrl}
                          alt={p.name}
                          className="w-10 h-10 rounded-xl object-cover border border-teal-300 shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-teal-600 text-white font-extrabold text-sm flex items-center justify-center shadow-xs shrink-0">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 text-sm truncate">{p.name}</h4>
                        <p className="text-xs text-slate-500">
                          DNI: <span className="font-semibold text-slate-700">{p.dni}</span> | {p.age} años
                        </p>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-teal-800">
                            {p.healthInsurance}
                          </span>
                          {p.healthDeclaration?.bloodType && (
                            <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                              🩸 {p.healthDeclaration.bloodType}
                            </span>
                          )}
                          {pAllergy && (
                            <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                              ⚠ Alergia
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <ChevronRight className={`w-5 h-5 shrink-0 ${isSelected ? 'text-teal-600' : 'text-slate-300'}`} />
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Columna Derecha: Historia Clínica Completa */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 lg:col-span-2 flex flex-col justify-between space-y-6">
          {selectedPatient ? (
            <div className="space-y-6">
              {/* Header del Paciente */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center space-x-4 min-w-0">
                  {selectedPatient.photoUrl ? (
                    <img
                      src={selectedPatient.photoUrl}
                      alt={selectedPatient.name}
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-teal-500 shadow-md ring-2 ring-teal-200 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-teal-600 text-white font-extrabold text-3xl flex items-center justify-center shadow-md shrink-0">
                      {selectedPatient.name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <h3 className="text-2xl font-black text-slate-900 flex items-center gap-2 flex-wrap">
                      <span>{selectedPatient.name}</span>
                      {decl?.bloodType && (
                        <span className="text-xs bg-rose-50 text-rose-700 font-extrabold px-2.5 py-0.5 rounded-full border border-rose-200 inline-flex items-center gap-1">
                          <Droplets className="w-3 h-3" /> {decl.bloodType}
                        </span>
                      )}
                      {alertAllergy && (
                        <span className="text-xs bg-red-100 text-red-800 font-extrabold px-2.5 py-0.5 rounded-full border border-red-300 inline-flex items-center gap-1">
                          <ShieldAlert className="w-3.5 h-3.5" /> Alergia
                        </span>
                      )}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1">
                      <span>DNI: <strong className="text-slate-700">{selectedPatient.dni}</strong></span>
                      <span>•</span>
                      <span>Edad: <strong className="text-slate-700">{selectedPatient.age} años</strong></span>
                      {decl?.sex && (
                        <>
                          <span>•</span>
                          <span><strong className="text-slate-700">{decl.sex}</strong></span>
                        </>
                      )}
                      <span>•</span>
                      <span className="text-teal-700 font-bold">{selectedPatient.healthInsurance}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openEditPatientModal}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar Datos</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                    title="Imprimir Historia Clínica"
                  >
                    <Printer className="w-3.5 h-3.5 text-teal-600" />
                    <span>Imprimir HC</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenCreateEvolution}
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nueva Consulta / Evolución</span>
                  </button>
                </div>
              </div>

              {/* 4 Sub-pestañas Multiespecialidad */}
              <div className="flex flex-wrap xl:flex-nowrap gap-1.5 border-b border-slate-200 pb-2 text-xs font-extrabold">
                <button
                  type="button"
                  onClick={() => setActivePatientSubTab('ficha')}
                  className={`px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activePatientSubTab === 'ficha'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Resumen & Anamnesis</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActivePatientSubTab('evoluciones')}
                  className={`px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activePatientSubTab === 'evoluciones'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Evoluciones ({selectedPatient.evolutions?.length || 0})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActivePatientSubTab('especialidades')}
                  className={`px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activePatientSubTab === 'especialidades'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>Especialidades (15)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActivePatientSubTab('estudios')}
                  className={`px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activePatientSubTab === 'estudios'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Image className="w-3.5 h-3.5" />
                  <span>Estudios & Imágenes ({selectedPatient.xrays?.length || 0})</span>
                </button>
              </div>

              {/* ───────── SUBTAB 1: RESUMEN & ANAMNESIS ───────── */}
              {activePatientSubTab === 'ficha' && (
                <div className="space-y-5 animate-fade-in">
                  {/* Tarjetas superiores */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-teal-600" /> Cobertura, Contacto & Emergencias
                      </h4>
                      <div className="text-xs space-y-1.5">
                        <p><span className="text-slate-400 font-medium">Obra Social / Prepaga:</span> <strong className="text-slate-800">{selectedPatient.healthInsurance}</strong></p>
                        <p><span className="text-slate-400 font-medium">N° de Afiliado:</span> <strong className="text-slate-800">{selectedPatient.insuranceNumber || 'Sin información'}</strong></p>
                        <p><span className="text-slate-400 font-medium">Teléfono:</span> <strong className="text-teal-700">{selectedPatient.phone || 'N/A'}</strong></p>
                        <p><span className="text-slate-400 font-medium">Email:</span> <strong className="text-slate-700">{selectedPatient.email || 'N/A'}</strong></p>
                        <p><span className="text-slate-400 font-medium">Grupo Sanguíneo:</span> <strong className="text-rose-700">{decl?.bloodType || 'No registrado'}</strong></p>
                        {decl?.birthDate && (
                          <p><span className="text-slate-400 font-medium">Fecha de Nacimiento:</span> <strong className="text-slate-700">{formatDateAR(decl.birthDate)}</strong></p>
                        )}
                        <p><span className="text-slate-400 font-medium">Contacto de Emergencia:</span> <strong className="text-slate-800">{decl?.emergencyContact || 'No registrado'}</strong></p>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <HeartPulse className="w-4 h-4 text-teal-600" /> Alertas Clínicas & Antecedentes
                      </h4>

                      <div className={`border rounded-lg p-2.5 text-xs flex items-start gap-2 ${
                        alertAllergy
                          ? 'bg-red-50 border-red-300 text-red-900'
                          : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      }`}>
                        <ShieldAlert className={`w-4 h-4 shrink-0 mt-0.5 ${alertAllergy ? 'text-red-600' : 'text-emerald-600'}`} />
                        <div>
                          <strong className="block">Alergias Conocidas:</strong>
                          {selectedPatient.allergies || 'Ninguna registrada'}
                        </div>
                      </div>

                      <p className="text-xs text-slate-600">
                        <span className="font-bold text-slate-700">Antecedentes Personales:</span>{' '}
                        {selectedPatient.medicalHistory || 'Sin hallazgos de relevancia médica registrados.'}
                      </p>

                      {decl?.familyHistory && (
                        <p className="text-xs text-slate-600">
                          <span className="font-bold text-slate-700">Antecedentes Familiares:</span>{' '}
                          {decl.familyHistory}
                        </p>
                      )}

                      {(decl?.smokingHabit || decl?.alcoholHabit || decl?.physicalActivity) && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {decl.smokingHabit && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                              Tabaquismo: {decl.smokingHabit === 'no' ? 'No' : decl.smokingHabit === 'ex_fumador' ? 'Ex fumador' : 'Activo'}
                            </span>
                          )}
                          {decl.alcoholHabit && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                              Alcohol: {decl.alcoholHabit === 'no' ? 'No' : decl.alcoholHabit === 'ocasional' ? 'Ocasional' : 'Frecuente'}
                            </span>
                          )}
                          {decl.physicalActivity && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                              Actividad: {decl.physicalActivity === 'sedentario' ? 'Sedentario' : decl.physicalActivity === 'moderada' ? 'Moderada' : 'Regular'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Especialidades con Historia Cargada */}
                  <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <Stethoscope className="w-4 h-4 text-teal-600" />
                          <span>Especialidades con Historia Cargada ({activeSpecialtiesSummary.length} / 15)</span>
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Hacé clic en una especialidad para abrir su ficha clínica específica (incluye Odontología, Cardiología, Clínica Médica, Pediatría y las otras 11).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSpecialtyFromSummary(defaultSpecialty || 'clinica_medica')}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Abrir ficha de especialidad</span>
                      </button>
                    </div>

                    {activeSpecialtiesSummary.length === 0 ? (
                      <div className="bg-white border border-dashed border-slate-300 rounded-xl p-4 text-xs text-slate-500 text-center">
                        Este paciente aún no tiene fichas por especialidad cargadas. Usá <strong>Abrir ficha de especialidad</strong> o <strong>Nueva Consulta / Evolución</strong> para iniciar su historia en cualquiera de las 15 áreas médicas.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                        {activeSpecialtiesSummary.map(({ meta, summary, lastUpdated }) => (
                          <button
                            key={meta.id}
                            type="button"
                            onClick={() => openSpecialtyFromSummary(meta.id)}
                            className={`text-left p-3 rounded-xl border ${meta.borderColor} ${meta.bgLight} hover:shadow-md transition-all cursor-pointer group`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className={`font-extrabold text-xs ${meta.textColor} flex items-center gap-1.5`}>
                                <span className="text-base leading-none">{meta.icon}</span>
                                <span className="line-clamp-1">{meta.name.split('&')[0].split('/')[0].trim()}</span>
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                            </div>
                            <p className="text-[11px] font-semibold text-slate-700 line-clamp-1">{summary}</p>
                            {lastUpdated && (
                              <span className="block text-[10px] text-slate-400 mt-0.5">
                                Actualizado: {formatDateAR(lastUpdated)}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Declaración Jurada de Salud & Anamnesis */}
                  <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 border border-slate-800 space-y-4 shadow-md">
                    <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-800 pb-3">
                      <div className="flex items-center space-x-2">
                        <ClipboardList className="w-5 h-5 text-teal-400" />
                        <h4 className="text-sm font-extrabold tracking-wide text-white">
                          Declaración Jurada de Salud & Anamnesis
                        </h4>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={openHealthModal}
                          className="px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          <span>Editar Planilla</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs transition flex items-center gap-1.5 border border-slate-700 shadow-sm cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 text-teal-400" />
                          <span>Imprimir para Firma</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {decl?.hypertension && <span className="px-3 py-1 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">🔴 Hipertensión Arterial</span>}
                        {decl?.diabetes && <span className="px-3 py-1 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">🔴 Diabetes Mellitus</span>}
                        {decl?.cardiacDisease && <span className="px-3 py-1 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">❤️ Cardiopatía / Marcapasos</span>}
                        {decl?.anticoagulants && <span className="px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-bold">⚠️ Anticoagulados / Hemorragias</span>}
                        {decl?.respiratoryDisease && <span className="px-3 py-1 bg-teal-500/20 text-teal-300 border border-teal-500/40 rounded-full text-xs font-bold">🫁 Asma / Enf. Respiratoria</span>}
                        {decl?.hepatitis && <span className="px-3 py-1 bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 rounded-full text-xs font-bold">🩺 Hepatitis / Enf. Hepática</span>}
                        {decl?.epilepsy && <span className="px-3 py-1 bg-purple-500/20 text-purple-300 border border-purple-500/40 rounded-full text-xs font-bold">🧠 Epilepsia / Convulsiones</span>}
                        {decl?.customConditions?.map((cond, idx) => (
                          <span key={idx} className="px-3 py-1 bg-teal-500/20 text-teal-300 border border-teal-500/40 rounded-full text-xs font-bold">
                            🩺 {cond}
                          </span>
                        ))}
                        {decl?.localAnesthesiaAllergy && <span className="px-3 py-1 bg-red-600/30 text-red-200 border border-red-500/50 rounded-full text-xs font-extrabold">🛑 Alergia a Anestesia Local</span>}
                        {decl?.activeInfection && <span className="px-3 py-1 bg-orange-500/20 text-orange-300 border border-orange-500/40 rounded-full text-xs font-bold">🔥 Infección Activa</span>}
                        {decl?.fever && <span className="px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-bold">🌡️ Fiebre Reciente</span>}
                        {decl?.pregnantOrLactating && <span className="px-3 py-1 bg-sky-500/20 text-sky-300 border border-sky-500/40 rounded-full text-xs font-bold">🤰 Embarazo / Lactancia</span>}
                        {!decl && (
                          <span className="text-xs text-slate-400 italic">
                            No se ha completado la planilla de antecedentes y salud aún.
                          </span>
                        )}
                      </div>

                      {decl?.currentMedication ? (
                        <div className="bg-slate-800/90 border border-teal-500/40 rounded-xl p-3.5 flex items-start gap-3 text-xs text-slate-200">
                          <span className="text-lg leading-none">💊</span>
                          <div className="flex-1">
                            <strong className="block text-teal-400 font-extrabold uppercase tracking-wider text-[11px] mb-0.5">
                              Medicación Actual en Curso:
                            </strong>
                            <span className="font-bold text-white text-sm leading-relaxed block bg-slate-900/60 p-2 rounded-lg border border-slate-700/60">
                              {decl.currentMedication}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-3 text-xs text-slate-400 italic flex items-center gap-2">
                          <span>💊</span>
                          <span>Sin medicación en curso registrada en la planilla de salud.</span>
                        </div>
                      )}

                      {decl?.recentSurgeries && (
                        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-3.5 flex items-start gap-3 text-xs text-slate-200">
                          <span className="text-lg leading-none">🏥</span>
                          <div className="flex-1">
                            <strong className="block text-teal-400 font-extrabold uppercase tracking-wider text-[11px] mb-0.5">
                              Cirugías / Intervenciones Recientes:
                            </strong>
                            <span className="font-semibold text-slate-200 text-xs block bg-slate-900/60 p-2 rounded-lg border border-slate-700/60">
                              {decl.recentSurgeries}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ───────── SUBTAB 2: EVOLUCIONES MÉDICAS MULTIESPECIALIDAD ───────── */}
              {activePatientSubTab === 'evoluciones' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                        <Activity className="w-5 h-5 text-teal-600" />
                        <span>Evoluciones & Consultas Multiespecialidad</span>
                      </h4>
                      <p className="text-xs text-slate-500">
                        Registro cronológico unificado de todas las especialidades con motivo, diagnóstico, signos vitales y receta.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={evoSpecialtyFilter}
                        onChange={e => setEvoSpecialtyFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 focus:ring-2 focus:ring-teal-500 focus:outline-none cursor-pointer"
                      >
                        <option value="todas">Todas las especialidades</option>
                        {SPECIALTIES_LIST.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.icon} {s.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={handleOpenCreateEvolution}
                        className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Registrar Consulta / Evolución</span>
                      </button>
                    </div>
                  </div>

                  {filteredEvolutions.length === 0 ? (
                    <div className="text-center py-12 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                      <FilePlus className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                      <p className="font-bold text-slate-700 text-sm">
                        {evoSpecialtyFilter === 'todas'
                          ? 'Sin evoluciones clínicas registradas aún'
                          : 'No hay evoluciones para la especialidad seleccionada'}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Hacé clic en &quot;Registrar Consulta / Evolución&quot; para añadir una atención clínica con signos vitales y diagnóstico.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
                      {filteredEvolutions.map(evo => {
                        const specMeta = evo.specialty
                          ? resolveSpecialtyMeta(evo.specialty)
                          : evo.toothNumber
                          ? SPECIALTIES_LIST.find(s => s.id === 'odontologia')!
                          : resolveSpecialtyMeta(dentists.find(d => d.name === evo.dentistName)?.specialty);

                        const hasVitals =
                          evo.vitals &&
                          (evo.vitals.bloodPressure ||
                            evo.vitals.heartRate ||
                            evo.vitals.temperature ||
                            evo.vitals.spo2 ||
                            evo.vitals.weightKg);

                        return (
                          <div key={evo.id} className="relative pl-9 animate-fade-in">
                            <span
                              className="absolute left-0 top-2 w-7 h-7 rounded-full text-white font-bold text-sm flex items-center justify-center ring-4 ring-white shadow-xs"
                              style={{ backgroundColor: specMeta.badgeColor }}
                              title={specMeta.name}
                            >
                              {specMeta.icon}
                            </span>

                            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:border-teal-300 transition-all space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-black text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200 flex items-center gap-1">
                                    <Calendar className="w-3.5 h-3.5" />
                                    {formatDateAR(evo.date)}
                                  </span>
                                  <span className={`font-bold px-2.5 py-1 rounded-lg border ${specMeta.bgLight} ${specMeta.textColor} ${specMeta.borderColor}`}>
                                    {specMeta.icon} {specMeta.name.split('&')[0].split('/')[0].trim()}
                                  </span>
                                  <span className="font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                                    👨‍⚕️ {evo.dentistName}
                                  </span>
                                  {evo.toothNumber && (
                                    <span className="font-extrabold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200">
                                      Pieza #{evo.toothNumber}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditEvolution(evo)}
                                    className="text-slate-400 hover:text-teal-600 transition p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                                    title="Editar evolución clínica"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  {onDeleteClinicalEvolution && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteClinicalEvolution(selectedPatient.id, evo.id)}
                                      className="text-slate-400 hover:text-red-600 transition p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                                      title="Eliminar evolución"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {(evo.reason || evo.diagnosis) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                  {evo.reason && (
                                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Motivo de Consulta</span>
                                      <span className="font-semibold text-slate-800">{evo.reason}</span>
                                    </div>
                                  )}
                                  {evo.diagnosis && (
                                    <div className="bg-indigo-50/70 rounded-xl p-2.5 border border-indigo-200">
                                      <span className="text-[10px] font-bold uppercase text-indigo-500 block">Diagnóstico / Impresión Clínica</span>
                                      <span className="font-bold text-indigo-900">{evo.diagnosis}</span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {hasVitals && (
                                <div className="flex flex-wrap items-center gap-2 bg-teal-50/60 border border-teal-200/80 rounded-xl px-3 py-2 text-[11px] font-bold text-teal-900">
                                  <HeartPulse className="w-3.5 h-3.5 text-teal-600" />
                                  {evo.vitals?.bloodPressure && <span>TA: {evo.vitals.bloodPressure} mmHg</span>}
                                  {evo.vitals?.heartRate && <span>· FC: {evo.vitals.heartRate} lpm</span>}
                                  {evo.vitals?.temperature && <span>· Temp: {evo.vitals.temperature} °C</span>}
                                  {evo.vitals?.spo2 && <span>· SatO₂: {evo.vitals.spo2}%</span>}
                                  {evo.vitals?.weightKg && <span>· Peso: {evo.vitals.weightKg} kg</span>}
                                </div>
                              )}

                              <div className="text-sm text-slate-900 leading-relaxed">
                                <strong className="text-xs uppercase text-slate-500 block mb-0.5">
                                  Evolución Clínica / Conducta:
                                </strong>
                                <p className="text-slate-800 font-normal">{evo.treatment}</p>
                              </div>

                              {evo.prescription && (
                                <div className="text-xs bg-emerald-50/70 p-3 rounded-xl border border-emerald-200 text-emerald-950 flex items-start gap-2">
                                  <Pill className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                  <div>
                                    <strong className="block text-emerald-800 mb-0.5">Prescripción / Indicaciones:</strong>
                                    <span>{evo.prescription}</span>
                                  </div>
                                </div>
                              )}

                              {(evo.notes || evo.nextControl) && (
                                <div className="text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 text-slate-700 space-y-1">
                                  {evo.notes && (
                                    <div>
                                      <strong className="text-slate-800">Observaciones: </strong>
                                      <span>{evo.notes}</span>
                                    </div>
                                  )}
                                  {evo.nextControl && (
                                    <div className="text-teal-700 font-bold">
                                      Próximo control sugerido: {evo.nextControl}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ───────── SUBTAB 3: FICHAS POR ESPECIALIDAD (15) ───────── */}
              {activePatientSubTab === 'especialidades' && (
                <div className="animate-fade-in pt-1">
                  <SpecialtyRecordHub
                    key={`${selectedPatient.id}-${selectedSpecialtyForHub}`}
                    patient={selectedPatient}
                    onUpdatePatient={upd => {
                      if (onUpdatePatient) onUpdatePatient(upd);
                    }}
                    onUpdateOdontogramFindings={onUpdateOdontogramFindings}
                    conditionColors={conditionColors}
                    initialSpecialty={selectedSpecialtyForHub}
                  />
                </div>
              )}

              {/* ───────── SUBTAB 4: ESTUDIOS DIAGNÓSTICOS & IMÁGENES ───────── */}
              {activePatientSubTab === 'estudios' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 border border-slate-800 space-y-4 shadow-md">
                    <div className="flex items-center justify-between flex-wrap gap-3 border-b border-slate-800 pb-3">
                      <div className="flex items-center space-x-2">
                        <FileCheck2 className="w-5 h-5 text-teal-400" />
                        <div>
                          <h4 className="text-sm font-extrabold tracking-wide text-white">
                            Estudios Diagnósticos & Imágenes ({filteredStudies.length})
                          </h4>
                          <p className="text-[11px] text-slate-400">
                            Laboratorios, ECG, radiografías, ecografías, tomografías, resonancias, espirometrías y más.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={studyTypeFilter}
                          onChange={e => setStudyTypeFilter(e.target.value)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none cursor-pointer"
                        >
                          <option value="todos">Todos los tipos</option>
                          {STUDY_TYPE_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>
                              {opt.icon} {opt.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => setShowXRayModal(true)}
                          className="px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Adjuntar Estudio / Imagen</span>
                        </button>
                      </div>
                    </div>

                    {filteredStudies.length === 0 ? (
                      <div className="text-center py-10 px-4 bg-slate-950/60 rounded-xl border border-slate-800/80">
                        <Camera className="w-9 h-9 text-slate-600 mx-auto mb-2" />
                        <p className="text-xs text-slate-300 font-semibold">
                          No hay estudios diagnósticos cargados para este filtro.
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Podés adjuntar archivos desde tu PC o pegar una URL de imagen de laboratorio, ECG, ecografía o radiografía.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {filteredStudies.map(st => {
                          const sMeta = getStudyMeta(st.type);
                          return (
                            <div
                              key={st.id}
                              onClick={() => setActiveXRayLightbox(st)}
                              className="group bg-slate-950 rounded-xl border border-slate-800 hover:border-teal-500/50 p-3 cursor-pointer transition-all hover:shadow-lg overflow-hidden flex flex-col justify-between"
                            >
                              <div className="relative aspect-video rounded-lg overflow-hidden bg-black mb-3">
                                <img
                                  src={st.imageUrl}
                                  alt={st.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-950/80 text-teal-300 border border-teal-500/30">
                                  {sMeta.icon} {sMeta.label.split('/')[0].trim()}
                                </span>
                                {onUpdatePatient && (
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleDeleteStudy(st.id);
                                    }}
                                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-950/80 text-slate-300 hover:text-rose-400 cursor-pointer"
                                    title="Eliminar estudio"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <div>
                                <div className="flex justify-between items-start gap-2">
                                  <h5 className="font-bold text-xs text-white group-hover:text-teal-300 transition-colors line-clamp-1">
                                    {st.title}
                                  </h5>
                                  <span className="text-[10px] text-slate-400 shrink-0">
                                    {formatDateAR(st.date)}
                                  </span>
                                </div>
                                {st.specialty && (
                                  <span className="block text-[10px] text-teal-400 font-semibold mt-0.5">
                                    {st.specialty}
                                  </span>
                                )}
                                {st.notes && (
                                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{st.notes}</p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-slate-400 text-center py-20">
              Seleccioná un paciente de la lista para ver su historia clínica completa.
            </p>
          )}
        </div>
      </div>

      {/* ───────── MODAL REGISTRAR / EDITAR CONSULTA MULTIESPECIALIDAD ───────── */}
      {showEvolutionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-teal-600 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Activity className="w-5 h-5" />
                {editingEvolutionId ? 'Editar Consulta / Evolución' : 'Nueva Consulta / Evolución Médica'}
              </h3>
              <button type="button" onClick={() => setShowEvolutionModal(false)} className="text-teal-100 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvolution} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Fecha *</label>
                  <input
                    type="date"
                    required
                    value={evoDate}
                    onChange={e => setEvoDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-slate-800 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Profesional Tratante *</label>
                  <select
                    value={evoDentist}
                    onChange={e => {
                      const docName = e.target.value;
                      setEvoDentist(docName);
                      const doc = dentists.find(d => d.name === docName);
                      if (doc) setEvoSpecialty(resolveSpecialtyMeta(doc.specialty).id);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  >
                    {dentists.map(d => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.specialty})
                      </option>
                    ))}
                    {dentists.length === 0 && (
                      <option value="Dr. Guillermo Navarro">Dr. Guillermo Navarro</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Especialidad *</label>
                  <select
                    value={evoSpecialty}
                    onChange={e => setEvoSpecialty(e.target.value as MedicalSpecialty)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  >
                    {SPECIALTIES_LIST.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.icon} {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Motivo de Consulta</label>
                  <input
                    type="text"
                    placeholder="Ej. Control de hipertensión, dolor abdominal, chequeo anual..."
                    value={evoReason}
                    onChange={e => setEvoReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Diagnóstico / Impresión Clínica</label>
                  <input
                    type="text"
                    placeholder="Ej. HTA estadio 1 controlada, Gastritis aguda..."
                    value={evoDiagnosis}
                    onChange={e => setEvoDiagnosis(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/40 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-semibold"
                  />
                </div>
              </div>

              {/* Signos vitales opcionales */}
              <div className="bg-teal-50/60 border border-teal-200 rounded-xl p-3">
                <span className="block text-[10px] font-extrabold uppercase text-teal-800 mb-2 flex items-center gap-1">
                  <HeartPulse className="w-3.5 h-3.5" /> Signos Vitales de la Consulta (Opcional)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input type="text" placeholder="TA (120/80)" value={evoBP} onChange={e => setEvoBP(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-teal-500" />
                  <input type="text" placeholder="FC (lpm)" value={evoHR} onChange={e => setEvoHR(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-teal-500" />
                  <input type="text" placeholder="Temp (°C)" value={evoTemp} onChange={e => setEvoTemp(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-teal-500" />
                  <input type="text" placeholder="SatO₂ (%)" value={evoSpo2} onChange={e => setEvoSpo2(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-teal-500" />
                  <input type="text" placeholder="Peso (kg)" value={evoWeight} onChange={e => setEvoWeight(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-teal-500" />
                </div>
              </div>

              {/* Pieza dental: SOLO visible si es Odontología */}
              {evoSpecialty === 'odontologia' && (
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">
                    🦷 Pieza Dental Intervenida (Solo Odontología, opcional)
                  </label>
                  <input
                    type="number"
                    placeholder="Ej. 16, 24, 36..."
                    value={evoTooth}
                    onChange={e => setEvoTooth(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-sky-50/40 font-semibold text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">
                  Evolución Clínica / Tratamiento o Conducta *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describa el examen físico, hallazgos y conducta médica tomada en la consulta..."
                  value={evoTreatment}
                  onChange={e => setEvoTreatment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">
                    Prescripción / Receta / Indicaciones
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Medicación, dosis, duración o estudios solicitados..."
                    value={evoPrescription}
                    onChange={e => setEvoPrescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/40 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">
                    Observaciones y Próximo Control
                  </label>
                  <input
                    type="text"
                    placeholder="Próximo control (ej. en 30 días con laboratorio)"
                    value={evoNextControl}
                    onChange={e => setEvoNextControl(e.target.value)}
                    className="w-full px-3 py-1.5 mb-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Notas adicionales..."
                    value={evoNotes}
                    onChange={e => setEvoNotes(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEvolutionModal(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-md transition cursor-pointer"
                >
                  Guardar Consulta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ───────── MODAL EDITAR DATOS DEL PACIENTE ───────── */}
      {showEditPatientModal && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-teal-400" /> Editar Ficha Filiatoria del Paciente
              </h3>
              <button type="button" onClick={() => setShowEditPatientModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditPatient} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-4">
                {editPhotoUrl ? (
                  <img src={editPhotoUrl} alt="Foto" className="w-12 h-12 rounded-xl object-cover border-2 border-teal-500" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-teal-600 text-white font-bold text-lg flex items-center justify-center">
                    {editName.charAt(0).toUpperCase() || 'P'}
                  </div>
                )}
                <div className="flex-1 flex flex-wrap gap-2 items-center">
                  <label className="px-3 py-1.5 bg-teal-600 text-white font-bold rounded-lg hover:bg-teal-700 cursor-pointer inline-flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" /> Cambiar Foto
                    <input type="file" accept="image/*" onChange={e => handleImageFile(e, setEditPhotoUrl)} className="hidden" />
                  </label>
                  <input type="url" placeholder="O pegar URL..." value={editPhotoUrl} onChange={e => setEditPhotoUrl(e.target.value)} className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-slate-300" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Nombre Completo *</label>
                  <input type="text" required value={editName} onChange={e => setEditName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">DNI *</label>
                  <input type="text" required value={editDni} onChange={e => setEditDni(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Edad</label>
                  <input type="number" value={editAge} onChange={e => setEditAge(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">F. Nacimiento</label>
                  <input type="date" value={editBirthDate} onChange={e => setEditBirthDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Sexo</label>
                  <select value={editSex} onChange={e => setEditSex(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                    <option value="">No especificado</option>
                    <option value="Femenino">Femenino</option>
                    <option value="Masculino">Masculino</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-rose-700 uppercase mb-1">Grupo Sanguíneo</label>
                  <select value={editBloodType} onChange={e => setEditBloodType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/40 font-bold">
                    {BLOOD_TYPES.map(bt => (
                      <option key={bt || 'none'} value={bt}>
                        {bt || 'No especificado'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Teléfono</label>
                  <input type="text" value={editPhone} onChange={e => setEditPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Email</label>
                  <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Contacto Emergencia</label>
                  <input type="text" placeholder="Nombre y teléfono" value={editEmergencyContact} onChange={e => setEditEmergencyContact(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Obra Social / Prepaga</label>
                  <input type="text" value={editInsurance} onChange={e => setEditInsurance(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">N° de Afiliado</label>
                  <input type="text" value={editInsuranceNumber} onChange={e => setEditInsuranceNumber(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>

              <div>
                <label className="block font-bold text-red-700 uppercase mb-1">Alergias Conocidas</label>
                <input type="text" value={editAllergies} onChange={e => setEditAllergies(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-red-200 bg-red-50/40" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Antecedentes Personales</label>
                  <textarea rows={2} value={editMedicalHistory} onChange={e => setEditMedicalHistory(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Antecedentes Familiares</label>
                  <textarea rows={2} value={editFamilyHistory} onChange={e => setEditFamilyHistory(e.target.value)} placeholder="HTA, diabetes, cardiopatías familiares..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowEditPatientModal(false)} className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-sm cursor-pointer">
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ───────── MODAL REGISTRAR NUEVO PACIENTE ───────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-teal-600 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <UserPlus className="w-5 h-5" /> Alta de Nuevo Paciente
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-teal-100 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePatient} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-4">
                {photoUrl ? (
                  <img src={photoUrl} alt="Preview" className="w-12 h-12 rounded-xl object-cover border-2 border-teal-500" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400">
                    <Camera className="w-5 h-5" />
                  </div>
                )}
                <div className="flex-1 flex flex-wrap gap-2 items-center">
                  <label className="px-3 py-1.5 bg-teal-600 text-white font-bold rounded-lg hover:bg-teal-700 cursor-pointer inline-flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" /> Subir Foto
                    <input type="file" accept="image/*" onChange={e => handleImageFile(e, setPhotoUrl)} className="hidden" />
                  </label>
                  <input type="url" placeholder="O pega la URL de la foto..." value={photoUrl} onChange={e => setPhotoUrl(e.target.value)} className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-slate-300" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Nombre Completo *</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Ej. Ana Paula Fernández" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">DNI / Documento *</label>
                  <input type="text" value={dni} onChange={e => setDni(e.target.value)} placeholder="Ej. 35.123.456" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Edad *</label>
                  <input type="number" value={age} onChange={e => setAge(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-300" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">F. Nacimiento</label>
                  <input type="date" value={birthDate} onChange={e => setBirthDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Sexo</label>
                  <select value={sex} onChange={e => setSex(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                    <option value="">No especificado</option>
                    <option value="Femenino">Femenino</option>
                    <option value="Masculino">Masculino</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-rose-700 uppercase mb-1">Grupo Sanguíneo</label>
                  <select value={bloodType} onChange={e => setBloodType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/40 font-bold">
                    {BLOOD_TYPES.map(bt => (
                      <option key={bt || 'none'} value={bt}>
                        {bt || 'No especificado'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Teléfono Móvil *</label>
                  <input type="text" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+54 9 11 ..." className="w-full px-3 py-2 rounded-xl border border-slate-300" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Email</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="paciente@email.com" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Contacto Emergencia</label>
                  <input type="text" value={emergencyContact} onChange={e => setEmergencyContact(e.target.value)} placeholder="Nombre y teléfono" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Obra Social / Cobertura</label>
                  <input type="text" value={healthInsurance} onChange={e => setHealthInsurance(e.target.value)} placeholder="OSDE, Swiss Medical, IOMA, Particular..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">N° de Afiliado</label>
                  <input type="text" value={insuranceNumber} onChange={e => setInsuranceNumber(e.target.value)} placeholder="N° credencial" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>

              <div>
                <label className="block font-bold text-red-700 uppercase mb-1">Alergias Medicamentosas o del Paciente</label>
                <input type="text" value={allergies} onChange={e => setAllergies(e.target.value)} placeholder="Ej. Penicilina, Látex, Aspirina (o 'Ninguna')" className="w-full px-3 py-2 rounded-xl border border-red-200 bg-red-50/50 text-red-900" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Antecedentes Personales</label>
                  <textarea rows={2} value={medicalHistory} onChange={e => setMedicalHistory(e.target.value)} placeholder="Diabetes, hipertensión, cirugías..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Antecedentes Familiares</label>
                  <textarea rows={2} value={familyHistory} onChange={e => setFamilyHistory(e.target.value)} placeholder="HTA, cardiopatías, diabetes familiar..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-md cursor-pointer">
                  Guardar Paciente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ───────── MODAL ADJUNTAR ESTUDIO DIAGNÓSTICO MULTIESPECIALIDAD ───────── */}
      {showXRayModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2 text-teal-400">
                <FileCheck2 className="w-5 h-5" /> Adjuntar Estudio Diagnóstico / Imagen
              </h3>
              <button type="button" onClick={() => setShowXRayModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddStudy} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">Título del Estudio *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Hemograma completo, ECG basal, Eco abdominal, Rx tórax..."
                  value={xrayTitle}
                  onChange={e => setXRayTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-600 uppercase mb-1">Tipo de Estudio</label>
                  <select
                    value={xrayType}
                    onChange={e => setXRayType(e.target.value as MedicalStudyType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  >
                    {STUDY_TYPE_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.icon} {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 uppercase mb-1">Fecha</label>
                  <input
                    type="date"
                    value={xrayDate}
                    onChange={e => setXRayDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">Especialidad Asociada</label>
                <select
                  value={xraySpecialty}
                  onChange={e => setXRaySpecialty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
                >
                  {SPECIALTIES_LIST.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.icon} {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-slate-600 uppercase">Imagen del Estudio *</label>
                <div className="flex flex-wrap gap-2 items-center">
                  <label className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" /> Subir archivo desde PC
                    <input type="file" accept="image/*" onChange={e => handleImageFile(e, setXRayImage)} className="hidden" />
                  </label>
                  <span className="text-slate-400">o pegar URL:</span>
                </div>
                <input
                  type="text"
                  required
                  placeholder="https://... (o usá el botón Subir archivo desde PC)"
                  value={xrayImage}
                  onChange={e => setXRayImage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
                {xrayImage && (
                  <img src={xrayImage} alt="Vista previa" className="max-h-32 rounded-lg border border-slate-200 object-contain" />
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1">Informe / Hallazgos</label>
                <textarea
                  rows={2}
                  placeholder="Conclusión del estudio o valores relevantes..."
                  value={xrayNotes}
                  onChange={e => setXRayNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowXRayModal(false)} className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 font-bold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-xl shadow-md cursor-pointer">
                  Guardar Estudio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ───────── LIGHTBOX VISOR DE ESTUDIOS ───────── */}
      {activeXRayLightbox && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full bg-slate-950 border border-slate-800 rounded-2xl p-6 text-white space-y-4">
            <button
              type="button"
              onClick={() => setActiveXRayLightbox(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex items-center space-x-3 border-b border-slate-800 pb-3">
              <FileCheck2 className="w-5 h-5 text-teal-400" />
              <div>
                <h3 className="font-extrabold text-lg text-white">{activeXRayLightbox.title}</h3>
                <span className="text-xs text-teal-400 uppercase font-bold tracking-wider">
                  {getStudyMeta(activeXRayLightbox.type).label} • {formatDateAR(activeXRayLightbox.date)}
                  {activeXRayLightbox.specialty ? ` • ${activeXRayLightbox.specialty}` : ''}
                </span>
              </div>
            </div>

            <div className="max-h-[65vh] overflow-hidden rounded-xl bg-black flex items-center justify-center border border-slate-800">
              <img src={activeXRayLightbox.imageUrl} alt={activeXRayLightbox.title} className="max-h-[60vh] w-auto object-contain" />
            </div>

            {activeXRayLightbox.notes && (
              <p className="text-xs text-slate-300 bg-slate-900 p-3 rounded-xl border border-slate-800">
                <strong className="text-teal-400 block mb-0.5">Informe / Hallazgos:</strong>
                {activeXRayLightbox.notes}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ───────── MODAL DECLARACIÓN JURADA DE SALUD (ANAMNESIS) ───────── */}
      {showHealthModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 text-slate-100 rounded-2xl shadow-2xl border border-slate-800 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col animate-fade-in">
            <div className="bg-teal-600 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <ClipboardList className="w-5 h-5" /> Editar Declaración Jurada de Salud (Anamnesis)
              </h3>
              <button type="button" onClick={() => setShowHealthModal(false)} className="text-teal-100 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHealthDeclaration} className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
              <div>
                <h4 className="font-extrabold text-teal-400 uppercase tracking-wider mb-2 pb-1 border-b border-slate-800">
                  1. Enfermedades Preexistentes y Condiciones Crónicas
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={hypertension} onChange={e => setHypertension(e.target.checked)} /><span className="font-bold text-slate-200">🔴 Hipertensión Arterial</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={diabetes} onChange={e => setDiabetes(e.target.checked)} /><span className="font-bold text-slate-200">🔴 Diabetes Mellitus</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={cardiacDisease} onChange={e => setCardiacDisease(e.target.checked)} /><span className="font-bold text-slate-200">❤️ Cardiopatías / Marcapasos</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={anticoagulants} onChange={e => setAnticoagulants(e.target.checked)} /><span className="font-bold text-slate-200">⚠️ Anticoagulados / Hemorragias</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={respiratoryDisease} onChange={e => setRespiratoryDisease(e.target.checked)} /><span className="font-bold text-slate-200">🫁 Asma / Enf. Respiratoria</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={hepatitis} onChange={e => setHepatitis(e.target.checked)} /><span className="font-bold text-slate-200">🩺 Hepatitis / Enf. Hepática</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer sm:col-span-2"><input type="checkbox" checked={epilepsy} onChange={e => setEpilepsy(e.target.checked)} /><span className="font-bold text-slate-200">🧠 Epilepsia / Convulsiones</span></label>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-800 space-y-2">
                  <label className="block font-bold text-teal-300 uppercase">
                    Agregar Otra Enfermedad o Condición Preexistente:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Ej. Hipotiroidismo, Insuficiencia Renal, Lupus..."
                      value={newCustomInput}
                      onChange={e => setNewCustomInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomCondition();
                        }
                      }}
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100"
                    />
                    <button type="button" onClick={handleAddCustomCondition} className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold rounded-xl cursor-pointer">
                      Agregar
                    </button>
                  </div>

                  {customConditions.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {customConditions.map((cond, idx) => (
                        <span key={idx} className="px-3 py-1 bg-teal-950 border border-teal-500/50 text-teal-200 rounded-xl font-bold flex items-center gap-2">
                          <span>🩺 {cond}</span>
                          <button type="button" onClick={() => setCustomConditions(prev => prev.filter((_, i) => i !== idx))} className="text-teal-400 hover:text-red-400 cursor-pointer">
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-extrabold text-teal-400 uppercase tracking-wider mb-2 pb-1 border-b border-slate-800">
                  2. Estado Actual, Alergias y Embarazo
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center space-x-2 bg-red-950/40 p-2.5 rounded-xl border border-red-800/50 cursor-pointer"><input type="checkbox" checked={localAnesthesiaAllergy} onChange={e => setLocalAnesthesiaAllergy(e.target.checked)} /><span className="font-extrabold text-red-200">🛑 Alergia a Anestesia Local</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={activeInfection} onChange={e => setActiveInfection(e.target.checked)} /><span className="font-bold text-slate-200">🔥 Infección Activa</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={fever} onChange={e => setFever(e.target.checked)} /><span className="font-bold text-slate-200">🌡️ Fiebre Reciente</span></label>
                  <label className="flex items-center space-x-2 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 cursor-pointer"><input type="checkbox" checked={pregnantOrLactating} onChange={e => setPregnantOrLactating(e.target.checked)} /><span className="font-bold text-slate-200">🤰 Embarazo / Lactancia</span></label>
                </div>
              </div>

              <div>
                <h4 className="font-extrabold text-teal-400 uppercase tracking-wider mb-2 pb-1 border-b border-slate-800">
                  3. Hábitos & Antecedentes Familiares
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                  <select value={smokingHabit} onChange={e => setSmokingHabit(e.target.value as any)} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100">
                    <option value="">Tabaquismo...</option>
                    <option value="no">No fumador</option>
                    <option value="ex_fumador">Ex fumador</option>
                    <option value="activo">Fumador activo</option>
                  </select>
                  <select value={alcoholHabit} onChange={e => setAlcoholHabit(e.target.value as any)} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100">
                    <option value="">Alcohol...</option>
                    <option value="no">No consume</option>
                    <option value="ocasional">Ocasional</option>
                    <option value="frecuente">Frecuente</option>
                  </select>
                  <select value={physicalActivity} onChange={e => setPhysicalActivity(e.target.value as any)} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100">
                    <option value="">Actividad física...</option>
                    <option value="sedentario">Sedentario</option>
                    <option value="moderada">Moderada</option>
                    <option value="regular">Regular</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="Antecedentes heredofamiliares (diabetes, HTA, cáncer, cardiopatías)..."
                  value={declFamilyHistory}
                  onChange={e => setDeclFamilyHistory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200"
                />
              </div>

              <div>
                <h4 className="font-extrabold text-teal-400 uppercase tracking-wider mb-2 pb-1 border-b border-slate-800">
                  4. Medicación y Cirugías
                </h4>
                <div className="space-y-3">
                  <textarea rows={2} placeholder="Medicación actual en curso (fármacos, dosis, horarios)..." value={currentMedication} onChange={e => setCurrentMedication(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200" />
                  <textarea rows={2} placeholder="Cirugías o internaciones recientes..." value={recentSurgeries} onChange={e => setRecentSurgeries(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200" />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button type="button" onClick={() => setShowHealthModal(false)} className="px-4 py-2 font-bold text-slate-400 hover:bg-slate-800 rounded-xl cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 font-bold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-xl shadow-md cursor-pointer">
                  Guardar Planilla de Salud
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
