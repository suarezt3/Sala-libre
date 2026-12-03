import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import {HugeiconsIconComponent} from '@hugeicons/angular';
import {
  Calendar03Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Copy01Icon,
  Delete02Icon,
  Edit02Icon,
  MeetingRoomIcon,
  StickyNote01Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';
import {Reservation} from '../../models/booking.model';
import {
  buildWhatsAppSummary,
  formatDurationLabel,
  formatSpanishFullDate,
  getRoomName,
} from '../../utils/booking-logic';

@Component({
  selector: 'app-reservation-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HugeiconsIconComponent],
  templateUrl: './reservation-detail.html',
  styleUrl: './reservation-detail.css',
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class ReservationDetail {
  readonly reservation = input<Reservation | null>(null);
  readonly todayKey = input.required<string>();
  readonly saving = input<boolean>(false);

  readonly closeDetail = output<void>();
  readonly editReservation = output<Reservation>();
  readonly deleteReservation = output<Reservation>();
  readonly copiedSummary = output<string>();

  readonly confirmingDelete = signal(false);
  readonly copied = signal(false);

  readonly cancelIcon = Cancel01Icon;
  readonly calendarIcon = Calendar03Icon;
  readonly clockIcon = Clock01Icon;
  readonly groupIcon = UserGroupIcon;
  readonly roomIcon = MeetingRoomIcon;
  readonly noteIcon = StickyNote01Icon;
  readonly copyIcon = Copy01Icon;
  readonly checkIcon = CheckmarkCircle02Icon;
  readonly editIcon = Edit02Icon;
  readonly deleteIcon = Delete02Icon;

  readonly roomName = computed(() => {
    const res = this.reservation();
    return res ? getRoomName(res.roomId) : '';
  });

  readonly dateLabel = computed(() => {
    const res = this.reservation();
    return res ? formatSpanishFullDate(res.date, this.todayKey()) : '';
  });

  readonly durationLabel = computed(() => {
    const res = this.reservation();
    return res ? formatDurationLabel(res.startTime, res.endTime) : '';
  });

  constructor() {
    effect(() => {
      this.reservation();
      this.confirmingDelete.set(false);
      this.copied.set(false);
    });
  }

  onEscape(): void {
    if (this.reservation() && !this.saving()) {
      this.closeDetail.emit();
    }
  }

  onClose(): void {
    if (!this.saving()) {
      this.closeDetail.emit();
    }
  }

  onEdit(): void {
    const res = this.reservation();
    if (res) {
      this.editReservation.emit(res);
    }
  }

  requestDelete(): void {
    this.confirmingDelete.set(true);
  }

  cancelDelete(): void {
    this.confirmingDelete.set(false);
  }

  confirmDelete(): void {
    const res = this.reservation();
    if (res && !this.saving()) {
      this.deleteReservation.emit(res);
    }
  }

  async copySummary(): Promise<void> {
    const res = this.reservation();
    if (!res) {
      return;
    }
    const text = buildWhatsAppSummary(res, this.todayKey());
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      this.copied.set(true);
      this.copiedSummary.emit('Resumen copiado para compartir con tu equipo.');
    } catch {
      this.copiedSummary.emit('No se pudo copiar al portapapeles.');
    }
  }
}
