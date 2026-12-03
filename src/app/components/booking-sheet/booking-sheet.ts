import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {HugeiconsIconComponent} from '@hugeicons/angular';
import {
  AlertCircleIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  MeetingRoomIcon,
} from '@hugeicons/core-free-icons';
import {
  DURATION_PRESETS,
  OFFICE_END_HOUR,
  OFFICE_TEAMS,
  ROOMS,
  Reservation,
  ReservationDraft,
  RoomId,
  SuggestedSlot,
} from '../../models/booking.model';
import {
  addDaysToDateKey,
  findConflictingReservations,
  findNextAvailableSlot,
  formatDurationLabel,
  formatSpanishShortDate,
  getTimeOptions,
  isValidTimeRange,
  minutesToTime,
  timeToMinutes,
} from '../../utils/booking-logic';

@Component({
  selector: 'app-booking-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, HugeiconsIconComponent],
  templateUrl: './booking-sheet.html',
  styleUrl: './booking-sheet.css',
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class BookingSheet {
  readonly isOpen = input.required<boolean>();
  readonly initialDraft = input.required<ReservationDraft>();
  readonly reservations = input.required<Reservation[]>();
  readonly todayKey = input.required<string>();
  readonly saving = input<boolean>(false);
  readonly serverError = input<string | null>(null);

  readonly closeSheet = output<void>();
  readonly submitBooking = output<ReservationDraft>();

  readonly rooms = ROOMS;
  readonly officeTeams = OFFICE_TEAMS;
  readonly durationPresets = DURATION_PRESETS;
  readonly startTimeOptions = getTimeOptions(30).slice(0, -1); // 08:00 to 18:30
  readonly endTimeOptions = getTimeOptions(30).slice(1); // 08:30 to 19:00

  readonly cancelIcon = Cancel01Icon;
  readonly alertIcon = AlertCircleIcon;
  readonly checkIcon = CheckmarkCircle02Icon;
  readonly clockIcon = Clock01Icon;
  readonly roomIcon = MeetingRoomIcon;

  readonly isCustomTeamMode = signal(false);
  readonly attemptedSubmit = signal(false);

  readonly form = new FormGroup({
    roomId: new FormControl<RoomId>('sala-grande', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    date: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    startTime: new FormControl<string>('09:00', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    endTime: new FormControl<string>('10:00', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    team: new FormControl<string>('Desarrollo', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60)],
    }),
    reservedBy: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60)],
    }),
    title: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)],
    }),
    notes: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(300)],
    }),
  });

  // Reactive mirror signals for live conflict calculation
  readonly selectedRoomId = signal<RoomId>('sala-grande');
  readonly selectedDate = signal<string>('');
  readonly selectedStartTime = signal<string>('09:00');
  readonly selectedEndTime = signal<string>('10:00');
  readonly selectedTeam = signal<string>('Desarrollo');

  readonly isEditing = computed(() => Boolean(this.initialDraft().id));

  readonly tomorrowKey = computed(() => addDaysToDateKey(this.todayKey(), 1));

  readonly isRangeValid = computed(() =>
    isValidTimeRange(this.selectedStartTime(), this.selectedEndTime()),
  );

  readonly durationLabel = computed(() =>
    formatDurationLabel(this.selectedStartTime(), this.selectedEndTime()),
  );

  readonly currentDurationMinutes = computed(() => {
    const diff =
      timeToMinutes(this.selectedEndTime()) -
      timeToMinutes(this.selectedStartTime());
    return Number.isNaN(diff) || diff < 30 ? 60 : diff;
  });

  readonly conflicts = computed<Reservation[]>(() => {
    if (!this.selectedDate() || !this.isRangeValid()) {
      return [];
    }
    return findConflictingReservations(
      this.reservations(),
      this.selectedRoomId(),
      this.selectedDate(),
      this.selectedStartTime(),
      this.selectedEndTime(),
      this.initialDraft().id,
    );
  });

  readonly nextSuggestedSlot = computed<SuggestedSlot | null>(() => {
    if (this.conflicts().length === 0 || !this.selectedDate()) {
      return null;
    }
    return findNextAvailableSlot(
      this.reservations(),
      this.selectedRoomId(),
      this.selectedDate(),
      this.selectedStartTime(),
      this.currentDurationMinutes(),
      this.initialDraft().id,
    );
  });

  readonly suggestedSlotDateLabel = computed(() => {
    const slot = this.nextSuggestedSlot();
    if (!slot) {
      return '';
    }
    return formatSpanishShortDate(slot.date, this.todayKey());
  });

  constructor() {
    this.form.controls.roomId.valueChanges.subscribe((v) =>
      this.selectedRoomId.set(v),
    );
    this.form.controls.date.valueChanges.subscribe((v) =>
      this.selectedDate.set(v),
    );
    this.form.controls.startTime.valueChanges.subscribe((v) =>
      this.selectedStartTime.set(v),
    );
    this.form.controls.endTime.valueChanges.subscribe((v) =>
      this.selectedEndTime.set(v),
    );
    this.form.controls.team.valueChanges.subscribe((v) =>
      this.selectedTeam.set(v),
    );

    effect(() => {
      const open = this.isOpen();
      const draft = this.initialDraft();
      if (open) {
        this.attemptedSubmit.set(false);
        const isPresetTeam =
          draft.team.trim().length === 0 ||
          this.officeTeams.includes(draft.team);
        this.isCustomTeamMode.set(!isPresetTeam);

        const initialTeam =
          draft.team.trim().length > 0 ? draft.team : this.officeTeams[0];

        this.form.reset({
          roomId: draft.roomId,
          date: draft.date,
          startTime: draft.startTime,
          endTime: draft.endTime,
          team: initialTeam,
          reservedBy: draft.reservedBy,
          title: draft.title,
          notes: draft.notes ?? '',
        });

        this.selectedRoomId.set(draft.roomId);
        this.selectedDate.set(draft.date);
        this.selectedStartTime.set(draft.startTime);
        this.selectedEndTime.set(draft.endTime);
        this.selectedTeam.set(initialTeam);
      }
    });
  }

  onEscape(): void {
    if (this.isOpen() && !this.saving()) {
      this.closeSheet.emit();
    }
  }

  onBackdropClick(): void {
    if (!this.saving()) {
      this.closeSheet.emit();
    }
  }

  selectRoom(roomId: RoomId): void {
    this.form.controls.roomId.setValue(roomId);
  }

  setQuickDate(dateKey: string): void {
    this.form.controls.date.setValue(dateKey);
  }

  onStartTimeSelected(): void {
    const startMins = timeToMinutes(this.form.controls.startTime.value);
    const endMins = timeToMinutes(this.form.controls.endTime.value);
    if (!Number.isNaN(startMins) && (Number.isNaN(endMins) || endMins <= startMins)) {
      const nextEnd = Math.min(OFFICE_END_HOUR * 60, startMins + 60);
      this.form.controls.endTime.setValue(minutesToTime(nextEnd));
    }
  }

  applyDurationPreset(minutes: number): void {
    const startMins = timeToMinutes(this.form.controls.startTime.value);
    if (Number.isNaN(startMins)) {
      return;
    }
    const maxEnd = OFFICE_END_HOUR * 60;
    let targetEnd = startMins + minutes;
    if (targetEnd > maxEnd) {
      const adjustedStart = Math.max(8 * 60, maxEnd - minutes);
      this.form.controls.startTime.setValue(minutesToTime(adjustedStart));
      targetEnd = maxEnd;
    }
    this.form.controls.endTime.setValue(minutesToTime(targetEnd));
  }

  applySuggestedSlot(slot: SuggestedSlot): void {
    this.form.controls.date.setValue(slot.date);
    this.form.controls.startTime.setValue(slot.startTime);
    this.form.controls.endTime.setValue(slot.endTime);
  }

  selectPresetTeam(team: string): void {
    this.isCustomTeamMode.set(false);
    this.form.controls.team.setValue(team);
  }

  enableCustomTeam(): void {
    this.isCustomTeamMode.set(true);
    if (this.officeTeams.includes(this.form.controls.team.value)) {
      this.form.controls.team.setValue('');
    }
  }

  onSubmit(): void {
    this.attemptedSubmit.set(true);
    this.form.markAllAsTouched();

    if (
      this.form.invalid ||
      !this.isRangeValid() ||
      this.conflicts().length > 0 ||
      this.saving()
    ) {
      return;
    }

    const raw = this.form.getRawValue();
    this.submitBooking.emit({
      id: this.initialDraft().id,
      roomId: raw.roomId,
      date: raw.date,
      startTime: raw.startTime,
      endTime: raw.endTime,
      team: raw.team.trim(),
      reservedBy: raw.reservedBy.trim(),
      title: raw.title.trim(),
      notes: raw.notes.trim() || undefined,
    });
  }

  hasFieldError(controlName: 'team' | 'reservedBy' | 'title' | 'date'): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.touched || this.attemptedSubmit());
  }
}
