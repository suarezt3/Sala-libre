import {ChangeDetectionStrategy, Component, computed, input, output} from '@angular/core';
import {HugeiconsIconComponent} from '@hugeicons/angular';
import {
  Add01Icon,
  ArrowRight01Icon,
  Clock01Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';
import {
  MeetingRoom,
  Reservation,
  TimelineSlot,
} from '../../models/booking.model';
import {buildDayTimeline} from '../../utils/booking-logic';

export interface SlotBookEvent {
  room: MeetingRoom;
  startTime: string;
  endTime: string;
}

@Component({
  selector: 'app-day-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HugeiconsIconComponent],
  templateUrl: './day-timeline.html',
  styleUrl: './day-timeline.css',
})
export class DayTimeline {
  readonly room = input.required<MeetingRoom>();
  readonly selectedDate = input.required<string>();
  readonly todayKey = input.required<string>();
  readonly nowMinutes = input.required<number>();
  readonly reservations = input.required<Reservation[]>();
  readonly compactHeader = input<boolean>(false);

  readonly selectFreeSlot = output<SlotBookEvent>();
  readonly selectReservation = output<Reservation>();

  readonly addIcon = Add01Icon;
  readonly arrowIcon = ArrowRight01Icon;
  readonly clockIcon = Clock01Icon;
  readonly groupIcon = UserGroupIcon;

  readonly slots = computed<TimelineSlot[]>(() =>
    buildDayTimeline(
      this.room().id,
      this.selectedDate(),
      this.reservations(),
      this.todayKey(),
      this.nowMinutes(),
    ),
  );

  readonly dayBookingsCount = computed(
    () =>
      this.reservations().filter(
        (res) =>
          res.roomId === this.room().id && res.date === this.selectedDate(),
      ).length,
  );

  readonly freeSlotsCount = computed(
    () => this.slots().filter((slot) => slot.status === 'free').length,
  );

  onFreeSlotClick(slot: TimelineSlot): void {
    this.selectFreeSlot.emit({
      room: this.room(),
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
  }

  onReservationClick(reservation: Reservation): void {
    this.selectReservation.emit(reservation);
  }
}
