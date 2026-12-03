import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {HugeiconsIconComponent} from '@hugeicons/angular';
import {
  Add01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  Cancel01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import {
  OFFICE_TEAMS,
  ROOMS,
  Reservation,
  RoomId,
} from '../../models/booking.model';
import {
  formatDurationLabel,
  formatSpanishFullDate,
  getRoomName,
  sortReservations,
} from '../../utils/booking-logic';

export interface ReservationDateGroup {
  dateKey: string;
  label: string;
  items: Reservation[];
}

@Component({
  selector: 'app-agenda-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, HugeiconsIconComponent],
  templateUrl: './agenda-list.html',
  styleUrl: './agenda-list.css',
})
export class AgendaList {
  readonly reservations = input.required<Reservation[]>();
  readonly todayKey = input.required<string>();

  readonly selectReservation = output<Reservation>();
  readonly createNew = output<void>();

  readonly rooms = ROOMS;

  readonly roomFilter = signal<'all' | RoomId>('all');
  readonly teamFilter = signal<string>('all');
  readonly searchQuery = signal<string>('');
  readonly showPast = signal<boolean>(false);

  readonly searchControl = new FormControl<string>('', {nonNullable: true});
  readonly teamControl = new FormControl<string>('all', {nonNullable: true});

  readonly searchIcon = Search01Icon;
  readonly cancelIcon = Cancel01Icon;
  readonly arrowIcon = ArrowRight01Icon;
  readonly calendarIcon = Calendar03Icon;
  readonly addIcon = Add01Icon;

  constructor() {
    this.searchControl.valueChanges.subscribe((value) => {
      this.searchQuery.set(value);
    });
    this.teamControl.valueChanges.subscribe((value) => {
      this.teamFilter.set(value);
    });
  }

  readonly availableTeams = computed<string[]>(() => {
    const teamSet = new Set<string>(OFFICE_TEAMS);
    for (const res of this.reservations()) {
      if (res.team.trim()) {
        teamSet.add(res.team.trim());
      }
    }
    return Array.from(teamSet).sort((a, b) => a.localeCompare(b, 'es'));
  });

  readonly filteredReservations = computed<Reservation[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const room = this.roomFilter();
    const team = this.teamFilter();
    const includePast = this.showPast();
    const today = this.todayKey();

    return sortReservations(
      this.reservations().filter((res) => {
        if (!includePast && res.date < today) {
          return false;
        }
        if (room !== 'all' && res.roomId !== room) {
          return false;
        }
        if (team !== 'all' && res.team !== team) {
          return false;
        }
        if (query.length > 0) {
          const haystack =
            `${res.title} ${res.team} ${res.reservedBy} ${getRoomName(res.roomId)} ${res.notes ?? ''}`.toLowerCase();
          return haystack.includes(query);
        }
        return true;
      }),
    );
  });

  readonly groupedReservations = computed<ReservationDateGroup[]>(() => {
    const groups = new Map<string, Reservation[]>();
    for (const res of this.filteredReservations()) {
      const existing = groups.get(res.date) ?? [];
      existing.push(res);
      groups.set(res.date, existing);
    }

    const today = this.todayKey();
    return Array.from(groups.entries()).map(([dateKey, items]) => ({
      dateKey,
      label: formatSpanishFullDate(dateKey, today),
      items,
    }));
  });

  readonly hasActiveFilters = computed(
    () =>
      this.roomFilter() !== 'all' ||
      this.teamFilter() !== 'all' ||
      this.searchQuery().trim().length > 0,
  );

  setRoomFilter(filter: 'all' | RoomId): void {
    this.roomFilter.set(filter);
  }

  togglePast(): void {
    this.showPast.update((val) => !val);
  }

  clearFilters(): void {
    this.roomFilter.set('all');
    this.teamFilter.set('all');
    this.searchQuery.set('');
    this.searchControl.setValue('');
    this.teamControl.setValue('all');
  }

  getRoomLabel(roomId: RoomId): string {
    return getRoomName(roomId);
  }

  getDuration(startTime: string, endTime: string): string {
    return formatDurationLabel(startTime, endTime);
  }

  onItemClick(reservation: Reservation): void {
    this.selectReservation.emit(reservation);
  }

  onCreateClick(): void {
    this.createNew.emit();
  }
}
