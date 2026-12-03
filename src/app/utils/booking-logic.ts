import {
  OFFICE_END_HOUR,
  OFFICE_START_HOUR,
  ROOMS,
  Reservation,
  RoomId,
  RoomLiveStatus,
  SuggestedSlot,
  TimelineSlot,
  UpcomingDayOption,
} from '../models/booking.model';

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const WEEKDAYS_LONG = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
const MONTHS_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function timeToMinutes(time: string): number {
  const parts = time.split(':');
  if (parts.length !== 2) {
    return NaN;
  }
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return NaN;
  }
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function isValidTimeRange(startTime: string, endTime: string): boolean {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return false;
  }
  return (
    start >= OFFICE_START_HOUR * 60 &&
    end <= OFFICE_END_HOUR * 60 &&
    end - start >= 30
  );
}

export function formatDurationLabel(startTime: string, endTime: string): string {
  const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (Number.isNaN(diff) || diff <= 0) {
    return '';
  }
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return hours === 1 ? '1 hora' : `${hours} horas`;
  }
  return `${hours} h ${minutes} min`;
}

export function getTimeOptions(stepMinutes = 30): string[] {
  const options: string[] = [];
  for (
    let mins = OFFICE_START_HOUR * 60;
    mins <= OFFICE_END_HOUR * 60;
    mins += stepMinutes
  ) {
    options.push(minutesToTime(mins));
  }
  return options;
}

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return formatDateKey(date);
}

export function isValidDateKey(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return false;
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  const candidate = new Date(year, month - 1, day);
  return (
    candidate.getFullYear() === year &&
    candidate.getMonth() === month - 1 &&
    candidate.getDate() === day
  );
}

export function getUpcomingDays(
  todayKey: string,
  count = 14,
): UpcomingDayOption[] {
  const days: UpcomingDayOption[] = [];
  for (let i = 0; i < count; i++) {
    const dateKey = addDaysToDateKey(todayKey, i);
    const date = parseDateKey(dateKey);
    const weekday = date.getDay();
    days.push({
      dateKey,
      weekdayShort: WEEKDAYS_SHORT[weekday],
      dayNumber: String(date.getDate()),
      monthShort: MONTHS_SHORT[date.getMonth()],
      relativeLabel: i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : null,
      isToday: i === 0,
      isWeekend: weekday === 0 || weekday === 6,
    });
  }
  return days;
}

export function formatSpanishFullDate(
  dateKey: string,
  todayKey: string,
): string {
  const date = parseDateKey(dateKey);
  const weekday = WEEKDAYS_LONG[date.getDay()];
  const dayNum = date.getDate();
  const month = MONTHS_LONG[date.getMonth()];
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  if (dateKey === todayKey) {
    return `Hoy · ${weekday} ${dayNum} de ${month}`;
  }
  if (dateKey === tomorrowKey) {
    return `Mañana · ${weekday} ${dayNum} de ${month}`;
  }
  return `${weekday} ${dayNum} de ${month}`;
}

export function formatSpanishShortDate(
  dateKey: string,
  todayKey: string,
): string {
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  if (dateKey === todayKey) {
    return 'Hoy';
  }
  if (dateKey === tomorrowKey) {
    return 'Mañana';
  }
  const date = parseDateKey(dateKey);
  return `${WEEKDAYS_SHORT[date.getDay()]} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function hasTimeOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const aStart = timeToMinutes(startA);
  const aEnd = timeToMinutes(endA);
  const bStart = timeToMinutes(startB);
  const bEnd = timeToMinutes(endB);
  if (
    Number.isNaN(aStart) ||
    Number.isNaN(aEnd) ||
    Number.isNaN(bStart) ||
    Number.isNaN(bEnd)
  ) {
    return false;
  }
  return aStart < bEnd && bStart < aEnd;
}

export function findConflictingReservations(
  reservations: Reservation[],
  roomId: RoomId,
  date: string,
  startTime: string,
  endTime: string,
  ignoreId?: string,
): Reservation[] {
  return reservations
    .filter(
      (res) =>
        res.roomId === roomId &&
        res.date === date &&
        res.id !== ignoreId &&
        hasTimeOverlap(startTime, endTime, res.startTime, res.endTime),
    )
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

export function sortReservations(reservations: Reservation[]): Reservation[] {
  return [...reservations].sort((a, b) => {
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}

export function getRoomName(roomId: RoomId): string {
  return ROOMS.find((room) => room.id === roomId)?.name ?? 'Sala';
}

export function getRoomLiveStatus(
  roomId: RoomId,
  reservations: Reservation[],
  selectedDateKey: string,
  todayKey: string,
  nowMinutes: number,
): RoomLiveStatus {
  const dayReservations = sortReservations(
    reservations.filter(
      (res) => res.roomId === roomId && res.date === selectedDateKey,
    ),
  );

  const totalOfficeMinutes = (OFFICE_END_HOUR - OFFICE_START_HOUR) * 60;
  const bookedMinutes = dayReservations.reduce(
    (sum, res) => sum + (timeToMinutes(res.endTime) - timeToMinutes(res.startTime)),
    0,
  );
  const freeHoursCount = Math.max(
    0,
    Math.round(((totalOfficeMinutes - bookedMinutes) / 60) * 10) / 10,
  );

  if (selectedDateKey === todayKey) {
    const current =
      dayReservations.find((res) => {
        const start = timeToMinutes(res.startTime);
        const end = timeToMinutes(res.endTime);
        return nowMinutes >= start && nowMinutes < end;
      }) ?? null;

    const upcoming =
      dayReservations.find((res) => timeToMinutes(res.startTime) > nowMinutes) ??
      null;

    if (current) {
      return {
        state: 'occupied',
        headline: `Ocupada hasta las ${current.endTime}`,
        detail: `${current.team} · ${current.reservedBy}`,
        currentReservation: current,
        nextReservation: upcoming,
        dayReservationCount: dayReservations.length,
        freeHoursCount,
      };
    }

    if (upcoming) {
      return {
        state: 'available',
        headline: 'Disponible ahora',
        detail: `Próxima reserva: ${upcoming.startTime} (${upcoming.team})`,
        currentReservation: null,
        nextReservation: upcoming,
        dayReservationCount: dayReservations.length,
        freeHoursCount,
      };
    }

    return {
      state: 'available',
      headline: 'Disponible hoy',
      detail:
        dayReservations.length > 0
          ? 'Sin más reservas por el resto del día'
          : 'Sin reservas programadas hoy',
      currentReservation: null,
      nextReservation: null,
      dayReservationCount: dayReservations.length,
      freeHoursCount,
    };
  }

  if (dayReservations.length === 0) {
    return {
      state: 'available',
      headline: 'Disponible todo el día',
      detail: 'Todos los horarios libres (08:00 – 19:00)',
      currentReservation: null,
      nextReservation: null,
      dayReservationCount: 0,
      freeHoursCount,
    };
  }

  const first = dayReservations[0];
  return {
    state: freeHoursCount <= 1 ? 'occupied' : 'upcoming',
    headline:
      dayReservations.length === 1
        ? '1 reserva programada'
        : `${dayReservations.length} reservas programadas`,
    detail: `Primera: ${first.startTime} – ${first.endTime} · ${first.team}`,
    currentReservation: null,
    nextReservation: first,
    dayReservationCount: dayReservations.length,
    freeHoursCount,
  };
}

export function buildDayTimeline(
  roomId: RoomId,
  dateKey: string,
  reservations: Reservation[],
  todayKey: string,
  nowMinutes: number,
): TimelineSlot[] {
  const dayRes = sortReservations(
    reservations.filter((res) => res.roomId === roomId && res.date === dateKey),
  );
  const slots: TimelineSlot[] = [];

  for (let hour = OFFICE_START_HOUR; hour < OFFICE_END_HOUR; hour++) {
    const startTime = minutesToTime(hour * 60);
    const endTime = minutesToTime((hour + 1) * 60);
    const matching =
      dayRes.find((res) =>
        hasTimeOverlap(startTime, endTime, res.startTime, res.endTime),
      ) ?? null;

    const isReservationStart = matching
      ? timeToMinutes(matching.startTime) >= hour * 60 &&
        timeToMinutes(matching.startTime) < (hour + 1) * 60
      : false;

    const isPast =
      dateKey < todayKey ||
      (dateKey === todayKey && (hour + 1) * 60 <= nowMinutes);

    slots.push({
      startTime,
      endTime,
      label: `${startTime} – ${endTime}`,
      status: matching ? 'occupied' : 'free',
      reservation: matching,
      isReservationStart,
      isPast,
    });
  }

  return slots;
}

export function findNextAvailableSlot(
  reservations: Reservation[],
  roomId: RoomId,
  startDateKey: string,
  preferredStartTime: string,
  durationMinutes = 60,
  ignoreId?: string,
  maxDaysAhead = 7,
): SuggestedSlot | null {
  const safeDuration = Math.max(30, durationMinutes);
  const minStart = OFFICE_START_HOUR * 60;
  const maxEnd = OFFICE_END_HOUR * 60;
  const initialMins = Number.isNaN(timeToMinutes(preferredStartTime))
    ? minStart
    : Math.max(minStart, timeToMinutes(preferredStartTime));

  for (let dayOffset = 0; dayOffset <= maxDaysAhead; dayOffset++) {
    const candidateDate = addDaysToDateKey(startDateKey, dayOffset);
    const startSearch = dayOffset === 0 ? initialMins : minStart;
    // Align to 30-minute boundary
    const alignedStart = Math.ceil(startSearch / 30) * 30;

    for (
      let cursor = alignedStart;
      cursor + safeDuration <= maxEnd;
      cursor += 30
    ) {
      const candidateStart = minutesToTime(cursor);
      const candidateEnd = minutesToTime(cursor + safeDuration);
      const conflicts = findConflictingReservations(
        reservations,
        roomId,
        candidateDate,
        candidateStart,
        candidateEnd,
        ignoreId,
      );
      if (conflicts.length === 0) {
        return {
          date: candidateDate,
          startTime: candidateStart,
          endTime: candidateEnd,
        };
      }
    }
  }

  return null;
}

export function buildWhatsAppSummary(
  reservation: Reservation,
  todayKey: string,
): string {
  const roomName = getRoomName(reservation.roomId);
  const dateLabel = formatSpanishFullDate(reservation.date, todayKey);
  const lines = [
    `Reserva confirmada en SalaLibre`,
    `Sala: ${roomName}`,
    `Fecha: ${dateLabel}`,
    `Horario: ${reservation.startTime} – ${reservation.endTime}`,
    `Equipo: ${reservation.team} (${reservation.reservedBy})`,
    `Motivo: ${reservation.title}`,
  ];
  if (reservation.notes?.trim()) {
    lines.push(`Notas: ${reservation.notes.trim()}`);
  }
  return lines.join('\n');
}

export function createInitialSeedReservations(todayKey: string): Reservation[] {
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const dayAfterKey = addDaysToDateKey(todayKey, 2);

  return [
    {
      id: 'res-seed-1',
      roomId: 'sala-grande',
      date: todayKey,
      startTime: '09:00',
      endTime: '10:30',
      team: 'Desarrollo',
      reservedBy: 'Mateo Vargas',
      title: 'Planificación Sprint 18',
      notes: 'Se usará pantalla 4K para tablero de tareas.',
      createdAt: `${todayKey}T07:30:00.000Z`,
    },
    {
      id: 'res-seed-2',
      roomId: 'sala-grande',
      date: todayKey,
      startTime: '14:00',
      endTime: '15:30',
      team: 'Dirección',
      reservedBy: 'Laura Mendoza',
      title: 'Revisión trimestral de resultados',
      notes: 'Reunión híbrida con enlace de videollamada.',
      createdAt: `${todayKey}T08:00:00.000Z`,
    },
    {
      id: 'res-seed-3',
      roomId: 'sala-pequena',
      date: todayKey,
      startTime: '10:00',
      endTime: '11:00',
      team: 'Diseño UX/UI',
      reservedBy: 'Sofía Herrera',
      title: 'Crítica de prototipos móviles',
      notes: 'Traer marcadores para la pizarra acrílica.',
      createdAt: `${todayKey}T08:15:00.000Z`,
    },
    {
      id: 'res-seed-4',
      roomId: 'sala-pequena',
      date: todayKey,
      startTime: '16:00',
      endTime: '17:00',
      team: 'Talento Humano',
      reservedBy: 'Daniela Cruz',
      title: 'Entrevista técnica Frontend',
      createdAt: `${todayKey}T08:40:00.000Z`,
    },
    {
      id: 'res-seed-5',
      roomId: 'sala-grande',
      date: tomorrowKey,
      startTime: '11:00',
      endTime: '12:00',
      team: 'Marketing',
      reservedBy: 'Andrés Salgado',
      title: 'Lanzamiento campaña Q2',
      notes: 'Presentación de creativos con todo el equipo.',
      createdAt: `${todayKey}T09:10:00.000Z`,
    },
    {
      id: 'res-seed-6',
      roomId: 'sala-pequena',
      date: tomorrowKey,
      startTime: '09:30',
      endTime: '10:30',
      team: 'Operaciones',
      reservedBy: 'Julián Torres',
      title: 'Seguimiento proveedores logísticos',
      createdAt: `${todayKey}T09:20:00.000Z`,
    },
    {
      id: 'res-seed-7',
      roomId: 'sala-grande',
      date: dayAfterKey,
      startTime: '10:00',
      endTime: '11:30',
      team: 'Producto',
      reservedBy: 'Valentina Gómez',
      title: 'Demo interna de nuevas funcionalidades',
      createdAt: `${todayKey}T10:00:00.000Z`,
    },
  ];
}
