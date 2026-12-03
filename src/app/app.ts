import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {HugeiconsIconComponent} from '@hugeicons/angular';
import {
  Add01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  MeetingRoomIcon,
  Moon02Icon,
  RefreshIcon,
  Sun02Icon,
  Task01Icon,
} from '@hugeicons/core-free-icons';
import {AgendaList} from './components/agenda-list/agenda-list';
import {BookingSheet} from './components/booking-sheet/booking-sheet';
import {DateStrip} from './components/date-strip/date-strip';
import {DayTimeline, SlotBookEvent} from './components/day-timeline/day-timeline';
import {ReservationDetail} from './components/reservation-detail/reservation-detail';
import {RoomCard} from './components/room-card/room-card';
import {
  ActiveTab,
  MeetingRoom,
  ROOMS,
  Reservation,
  ReservationDraft,
  RoomId,
  RoomLiveStatus,
} from './models/booking.model';
import {ReservationStore} from './services/reservation-store';
import {ThemeManager} from './services/theme-manager';
import {
  findNextAvailableSlot,
  formatSpanishShortDate,
  getRoomLiveStatus,
  getRoomName,
  minutesToTime,
  sortReservations,
} from './utils/booking-logic';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    HugeiconsIconComponent,
    DateStrip,
    RoomCard,
    DayTimeline,
    AgendaList,
    BookingSheet,
    ReservationDetail,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly store = inject(ReservationStore);
  readonly theme = inject(ThemeManager);

  readonly rooms = ROOMS;

  readonly activeTab = signal<ActiveTab>('salas');
  readonly selectedDate = signal<string>(this.store.todayKey());
  readonly focusedRoomId = signal<RoomId>('sala-grande');

  readonly bookingSheetOpen = signal<boolean>(false);
  readonly bookingServerError = signal<string | null>(null);
  readonly bookingDraft = signal<ReservationDraft>(
    this.buildDefaultDraft('sala-grande', this.store.todayKey()),
  );

  readonly selectedReservation = signal<Reservation | null>(null);
  readonly toastMessage = signal<string | null>(null);
  private toastTimeoutId: ReturnType<typeof setTimeout> | null = null;

  readonly roomIcon = MeetingRoomIcon;
  readonly calendarIcon = Calendar03Icon;
  readonly clockIcon = Clock01Icon;
  readonly agendaIcon = Task01Icon;
  readonly addIcon = Add01Icon;
  readonly sunIcon = Sun02Icon;
  readonly moonIcon = Moon02Icon;
  readonly refreshIcon = RefreshIcon;
  readonly checkIcon = CheckmarkCircle02Icon;

  readonly focusedRoom = computed<MeetingRoom>(
    () => this.rooms.find((r) => r.id === this.focusedRoomId()) ?? this.rooms[0],
  );

  readonly roomStatusMap = computed<Record<RoomId, RoomLiveStatus>>(() => {
    const reservations = this.store.reservations();
    const selectedDate = this.selectedDate();
    const today = this.store.todayKey();
    const nowMinutes = this.store.nowMinutes();

    return {
      'sala-grande': getRoomLiveStatus(
        'sala-grande',
        reservations,
        selectedDate,
        today,
        nowMinutes,
      ),
      'sala-pequena': getRoomLiveStatus(
        'sala-pequena',
        reservations,
        selectedDate,
        today,
        nowMinutes,
      ),
    };
  });

  readonly selectedDayReservations = computed<Reservation[]>(() => {
    const date = this.selectedDate();
    return sortReservations(
      this.store.reservations().filter((res) => res.date === date),
    );
  });

  readonly selectedDateShortLabel = computed(() =>
    formatSpanishShortDate(this.selectedDate(), this.store.todayKey()),
  );

  setTab(tab: ActiveTab): void {
    this.activeTab.set(tab);
  }

  onDateChange(dateKey: string): void {
    this.selectedDate.set(dateKey);
  }

  selectFocusedRoom(roomId: RoomId): void {
    this.focusedRoomId.set(roomId);
  }

  onInspectRoomSchedule(room: MeetingRoom): void {
    this.focusedRoomId.set(room.id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.activeTab.set('horarios');
    }
  }

  openNewBooking(roomId?: RoomId): void {
    const targetRoom = roomId ?? this.focusedRoomId();
    this.bookingServerError.set(null);
    this.bookingDraft.set(
      this.buildDefaultDraft(targetRoom, this.selectedDate()),
    );
    this.bookingSheetOpen.set(true);
  }

  openSlotBooking(event: SlotBookEvent): void {
    this.focusedRoomId.set(event.room.id);
    this.bookingServerError.set(null);
    this.bookingDraft.set({
      roomId: event.room.id,
      date: this.selectedDate(),
      startTime: event.startTime,
      endTime: event.endTime,
      team: 'Desarrollo',
      reservedBy: '',
      title: '',
      notes: '',
    });
    this.bookingSheetOpen.set(true);
  }

  openEditBooking(reservation: Reservation): void {
    this.selectedReservation.set(null);
    this.bookingServerError.set(null);
    this.bookingDraft.set({
      id: reservation.id,
      roomId: reservation.roomId,
      date: reservation.date,
      startTime: reservation.startTime,
      endTime: reservation.endTime,
      team: reservation.team,
      reservedBy: reservation.reservedBy,
      title: reservation.title,
      notes: reservation.notes ?? '',
    });
    this.bookingSheetOpen.set(true);
  }

  closeBookingSheet(): void {
    this.bookingSheetOpen.set(false);
    this.bookingServerError.set(null);
  }

  async handleBookingSubmit(draft: ReservationDraft): Promise<void> {
    this.bookingServerError.set(null);
    const result = draft.id
      ? await this.store.updateReservation(draft.id, draft)
      : await this.store.createReservation(draft);

    if (!result.ok) {
      this.bookingServerError.set(
        result.error ?? 'No pudimos guardar la reserva.',
      );
      return;
    }

    this.bookingSheetOpen.set(false);
    this.selectedDate.set(draft.date);
    this.focusedRoomId.set(draft.roomId);
    const roomLabel = getRoomName(draft.roomId);
    this.showToast(
      draft.id
        ? `Reserva actualizada en ${roomLabel} (${draft.startTime} – ${draft.endTime}).`
        : `¡Listo! ${roomLabel} reservada de ${draft.startTime} a ${draft.endTime}.`,
    );
  }

  openReservationDetail(reservation: Reservation): void {
    this.selectedReservation.set(reservation);
  }

  closeReservationDetail(): void {
    this.selectedReservation.set(null);
  }

  async handleDeleteReservation(reservation: Reservation): Promise<void> {
    const result = await this.store.deleteReservation(reservation.id);
    if (!result.ok) {
      this.showToast(result.error ?? 'No se pudo cancelar la reserva.');
      return;
    }
    this.selectedReservation.set(null);
    this.showToast(
      `Reserva cancelada. ${getRoomName(reservation.roomId)} quedó libre de ${reservation.startTime} a ${reservation.endTime}.`,
    );
  }

  onSummaryCopied(message: string): void {
    this.showToast(message);
  }

  getRoomLabel(roomId: RoomId): string {
    return getRoomName(roomId);
  }

  getRoomStatus(roomId: RoomId): RoomLiveStatus {
    return this.roomStatusMap()[roomId];
  }

  refreshReservations(): void {
    void this.store.loadReservations();
  }

  private buildDefaultDraft(roomId: RoomId, dateKey: string): ReservationDraft {
    const today = this.store.todayKey();
    const nowMins = this.store.nowMinutes();
    const preferredMins =
      dateKey === today
        ? Math.max(8 * 60, Math.min(18 * 60, Math.ceil(nowMins / 30) * 30))
        : 9 * 60;

    const suggestion = findNextAvailableSlot(
      this.store.reservations(),
      roomId,
      dateKey,
      minutesToTime(preferredMins),
      60,
    );

    return {
      roomId,
      date: suggestion?.date ?? dateKey,
      startTime: suggestion?.startTime ?? '09:00',
      endTime: suggestion?.endTime ?? '10:00',
      team: 'Desarrollo',
      reservedBy: '',
      title: '',
      notes: '',
    };
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    if (this.toastTimeoutId) {
      clearTimeout(this.toastTimeoutId);
    }
    this.toastTimeoutId = setTimeout(() => {
      this.toastMessage.set(null);
    }, 3600);
  }
}
