export type RoomId = 'sala-grande' | 'sala-pequena';

export type ActiveTab = 'salas' | 'horarios' | 'agenda';

export interface MeetingRoom {
  id: RoomId;
  name: string;
  shortName: string;
  capacity: number;
  location: string;
  description: string;
  amenities: string[];
  imageUrl: string;
  accentColor: 'teal' | 'sky';
}

export interface Reservation {
  id: string;
  roomId: RoomId;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  team: string;
  reservedBy: string;
  title: string;
  notes?: string;
  createdAt: string;
}

export interface ReservationDraft {
  id?: string;
  roomId: RoomId;
  date: string;
  startTime: string;
  endTime: string;
  team: string;
  reservedBy: string;
  title: string;
  notes?: string;
}

export type RoomStatusState = 'available' | 'occupied' | 'upcoming';

export interface RoomLiveStatus {
  state: RoomStatusState;
  headline: string;
  detail: string;
  currentReservation: Reservation | null;
  nextReservation: Reservation | null;
  dayReservationCount: number;
  freeHoursCount: number;
}

export interface TimelineSlot {
  startTime: string;
  endTime: string;
  label: string;
  status: 'free' | 'occupied';
  reservation: Reservation | null;
  isReservationStart: boolean;
  isPast: boolean;
}

export interface UpcomingDayOption {
  dateKey: string;
  weekdayShort: string;
  dayNumber: string;
  monthShort: string;
  relativeLabel: string | null;
  isToday: boolean;
  isWeekend: boolean;
}

export interface SuggestedSlot {
  date: string;
  startTime: string;
  endTime: string;
}

export const OFFICE_START_HOUR = 8;
export const OFFICE_END_HOUR = 19;

export const ROOMS: MeetingRoom[] = [
  {
    id: 'sala-grande',
    name: 'Sala Grande',
    shortName: 'Grande',
    capacity: 12,
    location: 'Piso 2 · Ala Norte',
    description: 'Ideal para reuniones de equipo, demos con clientes y sesiones de planificación.',
    amenities: ['12 personas', 'TV 4K 75"', 'Videoconferencia', 'Pizarra amplia'],
    imageUrl: '/assets/images/sala_grande_office_1796258497686.jpg',
    accentColor: 'teal',
  },
  {
    id: 'sala-pequena',
    name: 'Sala Pequeña',
    shortName: 'Pequeña',
    capacity: 6,
    location: 'Piso 2 · Ala Sur',
    description: 'Perfecta para sincronizaciones rápidas, entrevistas, 1:1 y revisiones de diseño.',
    amenities: ['6 personas', 'Pantalla 55"', 'Pizarra acrílica', 'Acústica privada'],
    imageUrl: '/assets/images/sala_pequena_office_1796258497875.jpg',
    accentColor: 'sky',
  },
];

export const OFFICE_TEAMS: string[] = [
  'Desarrollo',
  'Diseño UX/UI',
  'Producto',
  'Marketing',
  'Operaciones',
  'Ventas',
  'Talento Humano',
  'Dirección',
];

export const DURATION_PRESETS = [
  {label: '30 min', minutes: 30},
  {label: '1 hora', minutes: 60},
  {label: '1 h 30 m', minutes: 90},
  {label: '2 horas', minutes: 120},
];
