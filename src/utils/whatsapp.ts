import { Appointment } from '../types';

export const CLINIC_WHATSAPP_NUMBER = '5491178295317';
export const DEFAULT_CLINIC_ADDRESS = 'Av. San Martín 1450, Policonsultorio Central';

/**
 * Convierte una fecha 'YYYY-MM-DD' al formato argentino 'DD/MM/YYYY'.
 */
export function formatDateAR(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.trim().split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  if (!year || !month || !day) return dateStr;
  return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
}

/**
 * Normaliza un número de teléfono argentino al formato requerido por wa.me (sin +, sin espacios ni guiones).
 * Ejemplos:
 * - '11 2345-6789'       -> '5491123456789'
 * - '011 15-2345-6789'   -> '5491123456789'
 * - '15 4455-6677'       -> '5491144556677'
 * - '+54 9 11 7829-5317' -> '5491178295317'
 * - '54111523456789'     -> '5491123456789'
 * - ''                   -> ''
 */
export function normalizeWhatsAppPhone(phone?: string): string {
  if (!phone) return '';
  let digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return '';

  // Quitar prefijo internacional 00
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Ya está en formato internacional móvil argentino 549...
  if (digits.startsWith('549')) {
    // Limpiar eventual 15 luego del código de área 11 (5491115XXXXXXXX -> 54911XXXXXXXX)
    if (digits.startsWith('5491115') && digits.length === 15) {
      return `54911${digits.slice(7)}`;
    }
    return digits.length >= 12 ? digits : '';
  }

  // Formato 54 sin el 9 móvil (ej. 541123456789 o 54111523456789)
  if (digits.startsWith('54')) {
    let rest = digits.slice(2);
    if (rest.startsWith('1115') && rest.length === 12) {
      rest = `11${rest.slice(4)}`;
    }
    if (rest.startsWith('0')) {
      rest = rest.slice(1);
    }
    return `549${rest}`;
  }

  // Formato nacional con 0 inicial (ej. 011 15-2345-6789 o 011 2345-6789)
  if (digits.startsWith('0')) {
    let rest = digits.slice(1);
    if (rest.startsWith('1115') && rest.length === 12) {
      rest = `11${rest.slice(4)}`;
    }
    return `549${rest}`;
  }

  // Celular AMBA con 15 sin código de área (15 + 8 dígitos = 10 dígitos)
  if (digits.startsWith('15') && digits.length === 10) {
    return `54911${digits.slice(2)}`;
  }

  // Código de área + número (10 dígitos, ej. 1123456789)
  if (digits.length === 10) {
    return `549${digits}`;
  }

  // Número local AMBA sin código de área (8 dígitos)
  if (digits.length === 8) {
    return `54911${digits}`;
  }

  // Otro número internacional válido
  if (digits.length >= 11) {
    return digits;
  }

  return '';
}

export function formatPaymentStatusLabel(status?: Appointment['paymentStatus']): string {
  switch (status) {
    case 'seña_abonada':
      return 'Seña abonada (Mercado Pago)';
    case 'total_abonado':
      return 'Pago total acreditado (Mercado Pago)';
    case 'efectivo_consultorio':
      return 'Abona en consultorio';
    default:
      return 'A abonar en consultorio';
  }
}

export type WhatsAppMessageMode =
  | 'comprobante_paciente'
  | 'recordatorio_consultorio'
  | 'imprevisto_paciente'
  | 'imprevisto_consultorio';

export interface WhatsAppMessageOptions {
  mode: WhatsAppMessageMode;
  clinicAddress?: string;
  amountLabel?: string;
}

const shouldIncludeNotes = (notes?: string): boolean => {
  if (!notes) return false;
  const trimmed = notes.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith('turno reservado online por el paciente')) return false;
  if (trimmed.toLowerCase().startsWith('agendado en consultorio por recepción')) return false;
  return true;
};

/**
 * Construye el mensaje completo de WhatsApp con todos los datos del turno.
 */
export function buildAppointmentWhatsAppText(
  app: Appointment,
  options: WhatsAppMessageOptions
): string {
  const { mode, clinicAddress, amountLabel } = options;
  const dateAR = formatDateAR(app.date);
  const address = clinicAddress?.trim() || DEFAULT_CLINIC_ADDRESS;
  const roomNumber = app.roomNumber || 1;
  const paymentText = amountLabel?.trim() || formatPaymentStatusLabel(app.paymentStatus);

  const detailLines: string[] = [
    `• Código de turno: ${app.id}`,
    `• Paciente: ${app.patientName}`,
  ];

  if (app.dni && app.dni.trim() && app.dni.trim() !== 'S/D') {
    detailLines.push(`• DNI: ${app.dni.trim()}`);
  }
  if (mode === 'comprobante_paciente' && app.patientPhone?.trim()) {
    detailLines.push(`• Teléfono: ${app.patientPhone.trim()}`);
  }

  detailLines.push(
    `• Fecha: ${dateAR}`,
    `• Hora: ${app.time} hs`,
    `• Especialidad: ${app.specialty}`,
    `• Profesional: ${app.dentistName}`,
    `• Consultorio / Box: Box #${roomNumber}`
  );

  if (mode === 'comprobante_paciente' || app.paymentStatus === 'seña_abonada' || app.paymentStatus === 'total_abonado') {
    detailLines.push(`• Pago: ${paymentText}`);
  }

  detailLines.push(`• Dirección: ${address}`);

  if (shouldIncludeNotes(app.notes)) {
    detailLines.push(`• Notas: ${app.notes.trim()}`);
  }

  const detailsBlock = detailLines.join('\n');

  switch (mode) {
    case 'comprobante_paciente':
      return [
        `Hola *Colsul Policonsultorio*, acabo de reservar mi turno online:`,
        '',
        detailsBlock,
        '',
        'Adjunto comprobante de pago para confirmar la asistencia. ¡Muchas gracias!',
      ].join('\n');

    case 'recordatorio_consultorio':
      return [
        `Hola ${app.patientName}, te recordamos tu turno en *Colsul Policonsultorio*:`,
        '',
        detailsBlock,
        '',
        'Por favor confirma tu asistencia respondiendo a este mensaje. ¡Te esperamos!',
      ].join('\n');

    case 'imprevisto_paciente':
      return [
        `Hola *Colsul Policonsultorio*, te escribo por un imprevisto con mi turno:`,
        '',
        detailsBlock,
        '',
        'Necesito avisar / reprogramar esta cita. ¡Muchas gracias!',
      ].join('\n');

    case 'imprevisto_consultorio':
      return [
        `Hola ${app.patientName}, te contactamos desde *Colsul Policonsultorio* por un imprevisto con tu turno:`,
        '',
        detailsBlock,
        '',
        'Nos gustaría reprogramar tu cita. Por favor dinos qué día y horario te queda cómodo. ¡Muchas gracias!',
      ].join('\n');
  }
}

/**
 * Construye una URL segura de WhatsApp (wa.me) con teléfono normalizado y texto codificado.
 * Si el teléfono no es válido o está vacío, abre wa.me sin destinatario para elegir contacto.
 */
export function buildWhatsAppUrl(phone: string | undefined, text: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(text);
  if (normalized.length >= 10) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
