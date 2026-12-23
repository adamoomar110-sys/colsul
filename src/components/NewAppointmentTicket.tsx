import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  User,
  Stethoscope,
  X,
  BellRing,
  Sparkles,
  Globe,
  Building2,
  CreditCard,
  MessageCircle,
  Copy,
  Check,
  DoorOpen,
} from 'lucide-react';
import { Appointment } from '../types';
import {
  CLINIC_WHATSAPP_NUMBER,
  buildAppointmentWhatsAppText,
  buildWhatsAppUrl,
  formatDateAR,
} from '../utils/whatsapp';

interface NewAppointmentTicketProps {
  appointment: Appointment | null;
  onClose: () => void;
  clinicAddress?: string;
  clinicPhone?: string;
}

export const NewAppointmentTicket: React.FC<NewAppointmentTicketProps> = ({
  appointment,
  onClose,
  clinicAddress,
  clinicPhone,
}) => {
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);
  const [copied, setCopied] = useState(false);

  // Ref para evitar llamar setState del padre dentro del render o del updater
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Reiniciar contador cuando llega un turno nuevo
  useEffect(() => {
    if (!appointment) return;
    setProgress(100);
    setIsPaused(false);
    setCopied(false);
  }, [appointment]);

  // Decrementar barra de progreso sin disparar efectos colaterales dentro del updater
  useEffect(() => {
    if (!appointment || isPaused) return;

    const interval = setInterval(() => {
      setProgress(prev => Math.max(0, prev - 1));
    }, 100); // 100ms * 100 = 10 segundos

    return () => clearInterval(interval);
  }, [appointment, isPaused]);

  // Cerrar el ticket cuando llega a 0 (fuera del updater de estado)
  useEffect(() => {
    if (appointment && progress <= 0) {
      onCloseRef.current();
    }
  }, [appointment, progress]);

  const isOnline = appointment?.origin === 'online';

  const whatsappText = useMemo(() => {
    if (!appointment) return '';
    return buildAppointmentWhatsAppText(appointment, {
      mode: isOnline ? 'comprobante_paciente' : 'recordatorio_consultorio',
      clinicAddress,
    });
  }, [appointment, isOnline, clinicAddress]);

  const whatsappUrl = useMemo(() => {
    if (!appointment) return '#';
    const targetPhone = isOnline
      ? (clinicPhone?.trim() || CLINIC_WHATSAPP_NUMBER)
      : appointment.patientPhone;
    return buildWhatsAppUrl(targetPhone, whatsappText);
  }, [appointment, isOnline, clinicPhone, whatsappText]);

  const handleCopy = async () => {
    if (!whatsappText) return;
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignorar si clipboard no está disponible
    }
  };

  if (!appointment) return null;

  return (
    <div
      className="fixed bottom-6 right-6 z-50 max-w-sm w-full animate-bounce-short select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className={`border-2 text-white p-5 rounded-3xl shadow-2xl backdrop-blur-xl relative overflow-hidden ${
          isOnline
            ? 'bg-slate-950 border-sky-400 shadow-sky-500/30'
            : 'bg-slate-900 border-teal-400 shadow-teal-500/30'
        }`}
      >
        {/* Luz brillante decorativa */}
        <div
          className={`absolute -top-12 -right-12 w-32 h-32 rounded-full blur-xl pointer-events-none ${
            isOnline ? 'bg-sky-500/20' : 'bg-teal-500/20'
          }`}
        />

        {/* Barra de progreso decreciente (10 segundos, se pausa al pasar el mouse) */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-800">
          <div
            className={`h-full transition-all duration-100 ease-linear ${
              isOnline
                ? 'bg-gradient-to-r from-sky-400 to-indigo-400'
                : 'bg-gradient-to-r from-teal-400 to-emerald-400'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Encabezado del Ticket */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
          <div className="flex items-center space-x-2.5">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold border animate-pulse ${
                isOnline
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  : 'bg-teal-500/20 text-teal-300 border-teal-500/40'
              }`}
            >
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <span
                className={`text-[10px] font-extrabold uppercase tracking-widest flex items-center gap-1 ${
                  isOnline ? 'text-sky-400' : 'text-teal-400'
                }`}
              >
                <Sparkles className="w-3 h-3" />{' '}
                {isPaused ? 'Ticket en pausa' : 'Ticket en Pantalla (10s)'}
              </span>
              <h4 className="text-sm font-extrabold text-white">¡Nuevo Turno Registrado!</h4>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Cerrar ticket"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Badge de Canal / Origen */}
        <div className="mb-2 flex items-center justify-between gap-2 flex-wrap">
          {isOnline ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-500/20 text-sky-300 border border-sky-400/40">
              <Globe className="w-3 h-3 text-sky-400" />
              <span>Reserva Online (App Paciente)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/20 text-teal-300 border border-teal-400/40">
              <Building2 className="w-3 h-3 text-teal-400" />
              <span>Agendado en Consultorio</span>
            </span>
          )}

          {appointment.paymentStatus === 'seña_abonada' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              <CreditCard className="w-2.5 h-2.5 text-emerald-400" />
              <span>Seña MP OK</span>
            </span>
          )}
          {appointment.paymentStatus === 'total_abonado' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              <span>Total MP OK</span>
            </span>
          )}
        </div>

        {/* Detalle del Turno */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-200 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 gap-2">
            <div className="flex items-center space-x-2 min-w-0">
              <User
                className={`w-4 h-4 shrink-0 ${isOnline ? 'text-sky-400' : 'text-teal-400'}`}
              />
              <div className="min-w-0">
                <span className="text-[10px] text-slate-400 font-bold block">PACIENTE:</span>
                <strong className="text-white font-extrabold text-sm block truncate">
                  {appointment.patientName}
                </strong>
              </div>
            </div>
            {appointment.dni && (
              <span className="text-[10px] font-mono bg-slate-900 px-2 py-0.5 rounded text-slate-300 border border-slate-700 shrink-0">
                DNI: {appointment.dni}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center space-x-2 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 text-slate-300">
              <Calendar className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">FECHA:</span>
                <span className="font-bold text-white">{formatDateAR(appointment.date)}</span>
              </div>
            </div>

            <div className="flex items-center space-x-2 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 text-slate-300">
              <Clock className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">HORA:</span>
                <span className="font-bold text-teal-300">{appointment.time} hs</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 text-slate-300">
            <div className="flex items-center space-x-2 min-w-0">
              <Stethoscope className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-[10px] text-slate-400 font-bold block">
                  PROFESIONAL & ESPECIALIDAD:
                </span>
                <span className="font-bold text-white text-[11px] block truncate">
                  {appointment.dentistName}
                </span>
                <span className="text-emerald-300 text-[10px] block truncate">
                  {appointment.specialty}
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-lg bg-violet-500/20 text-violet-200 border border-violet-400/30 shrink-0">
              <DoorOpen className="w-3 h-3" />
              Box #{appointment.roomNumber || 1}
            </span>
          </div>
        </div>

        {/* Acciones WhatsApp / Copiar */}
        <div className="mt-3 pt-3 border-t border-slate-800 flex items-center gap-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-colors shadow-md shadow-emerald-950/40"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Enviar por WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-colors cursor-pointer"
            title="Copiar mensaje completo del turno"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
