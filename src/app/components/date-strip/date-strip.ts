import {ChangeDetectionStrategy, Component, computed, input, output} from '@angular/core';
import {HugeiconsIconComponent} from '@hugeicons/angular';
import {Calendar03Icon} from '@hugeicons/core-free-icons';
import {Reservation, UpcomingDayOption} from '../../models/booking.model';
import {
  formatSpanishFullDate,
  getUpcomingDays,
} from '../../utils/booking-logic';

@Component({
  selector: 'app-date-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HugeiconsIconComponent],
  templateUrl: './date-strip.html',
  styleUrl: './date-strip.css',
})
export class DateStrip {
  readonly selectedDate = input.required<string>();
  readonly todayKey = input.required<string>();
  readonly reservations = input.required<Reservation[]>();

  readonly dateChange = output<string>();

  readonly calendarIcon = Calendar03Icon;

  readonly days = computed<UpcomingDayOption[]>(() =>
    getUpcomingDays(this.todayKey(), 14),
  );

  readonly formattedSelectedDate = computed(() =>
    formatSpanishFullDate(this.selectedDate(), this.todayKey()),
  );

  readonly bookingCountByDate = computed<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    for (const res of this.reservations()) {
      counts[res.date] = (counts[res.date] ?? 0) + 1;
    }
    return counts;
  });

  readonly isCustomDateSelected = computed(() => {
    const selected = this.selectedDate();
    return !this.days().some((day) => day.dateKey === selected);
  });

  selectDay(dateKey: string): void {
    this.dateChange.emit(dateKey);
  }

  onDateInputChange(event: Event): void {
    const inputEl = event.target as HTMLInputElement | null;
    if (inputEl && inputEl.value) {
      this.dateChange.emit(inputEl.value);
    }
  }

  getCount(dateKey: string): number {
    return this.bookingCountByDate()[dateKey] ?? 0;
  }
}
