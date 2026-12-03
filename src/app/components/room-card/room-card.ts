import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {HugeiconsIconComponent} from '@hugeicons/angular';
import {
  Add01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  MeetingRoomIcon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';
import {
  MeetingRoom,
  Reservation,
  RoomLiveStatus,
} from '../../models/booking.model';

@Component({
  selector: 'app-room-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HugeiconsIconComponent],
  templateUrl: './room-card.html',
  styleUrl: './room-card.css',
})
export class RoomCard {
  readonly room = input.required<MeetingRoom>();
  readonly status = input.required<RoomLiveStatus>();
  readonly isSelected = input<boolean>(false);

  readonly bookRoom = output<MeetingRoom>();
  readonly inspectSchedule = output<MeetingRoom>();
  readonly inspectReservation = output<Reservation>();

  readonly imageFailed = signal(false);

  readonly addIcon = Add01Icon;
  readonly calendarIcon = Calendar03Icon;
  readonly availableIcon = CheckmarkCircle02Icon;
  readonly clockIcon = Clock01Icon;
  readonly roomIcon = MeetingRoomIcon;
  readonly groupIcon = UserGroupIcon;

  readonly amenitiesText = computed(() => this.room().amenities.join(' · '));

  readonly freeHoursLabel = computed(() => {
    const hours = this.status().freeHoursCount;
    if (hours <= 0) {
      return 'Sin horas libres';
    }
    return hours === 1 ? '1 h libre hoy' : `${hours} h libres`;
  });

  onImageError(): void {
    this.imageFailed.set(true);
  }

  onBookClick(): void {
    this.bookRoom.emit(this.room());
  }

  onScheduleClick(): void {
    this.inspectSchedule.emit(this.room());
  }

  onActiveReservationClick(reservation: Reservation): void {
    this.inspectReservation.emit(reservation);
  }
}
