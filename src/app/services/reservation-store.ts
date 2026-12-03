import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {
  Reservation,
  ReservationDraft,
} from '../models/booking.model';
import {
  createInitialSeedReservations,
  formatDateKey,
  sortReservations,
} from '../utils/booking-logic';

export interface SaveReservationResult {
  ok: boolean;
  reservation?: Reservation;
  error?: string;
}

@Injectable({providedIn: 'root'})
export class ReservationStore {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly _reservations = signal<Reservation[]>([]);
  private readonly _loading = signal<boolean>(true);
  private readonly _saving = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);
  private readonly _now = signal<Date>(new Date());

  readonly reservations = this._reservations.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();
  readonly error = this._error.asReadonly();
  readonly now = this._now.asReadonly();

  readonly todayKey = computed(() => formatDateKey(this._now()));
  readonly nowMinutes = computed(() => {
    const current = this._now();
    return current.getHours() * 60 + current.getMinutes();
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      void this.loadReservations();
      // Keep live room availability fresh every 30 seconds
      window.setInterval(() => {
        this._now.set(new Date());
      }, 30_000);
    } else {
      this._reservations.set(
        sortReservations(createInitialSeedReservations(this.todayKey())),
      );
      this._loading.set(false);
    }
  }

  async loadReservations(): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      const response = await firstValueFrom(
        this.http.get<{reservations: Reservation[]}>('/api/reservations'),
      );
      this._reservations.set(sortReservations(response.reservations ?? []));
    } catch {
      this._error.set(
        'No pudimos sincronizar las reservas con el servidor. Intenta actualizar.',
      );
      if (this._reservations().length === 0) {
        this._reservations.set(
          sortReservations(createInitialSeedReservations(this.todayKey())),
        );
      }
    } finally {
      this._loading.set(false);
    }
  }

  async createReservation(
    draft: ReservationDraft,
  ): Promise<SaveReservationResult> {
    this._saving.set(true);
    this._error.set(null);
    try {
      const response = await firstValueFrom(
        this.http.post<{reservation: Reservation}>('/api/reservations', draft),
      );
      const created = response.reservation;
      this._reservations.update((list) => sortReservations([...list, created]));
      return {ok: true, reservation: created};
    } catch (err) {
      return {ok: false, error: this.extractErrorMessage(err)};
    } finally {
      this._saving.set(false);
    }
  }

  async updateReservation(
    id: string,
    draft: ReservationDraft,
  ): Promise<SaveReservationResult> {
    this._saving.set(true);
    this._error.set(null);
    try {
      const response = await firstValueFrom(
        this.http.put<{reservation: Reservation}>(
          `/api/reservations/${encodeURIComponent(id)}`,
          draft,
        ),
      );
      const updated = response.reservation;
      this._reservations.update((list) =>
        sortReservations(
          list.map((item) => (item.id === updated.id ? updated : item)),
        ),
      );
      return {ok: true, reservation: updated};
    } catch (err) {
      return {ok: false, error: this.extractErrorMessage(err)};
    } finally {
      this._saving.set(false);
    }
  }

  async deleteReservation(id: string): Promise<{ok: boolean; error?: string}> {
    this._saving.set(true);
    this._error.set(null);
    try {
      await firstValueFrom(
        this.http.delete<{deletedId: string}>(
          `/api/reservations/${encodeURIComponent(id)}`,
        ),
      );
      this._reservations.update((list) =>
        list.filter((item) => item.id !== id),
      );
      return {ok: true};
    } catch (err) {
      return {ok: false, error: this.extractErrorMessage(err)};
    } finally {
      this._saving.set(false);
    }
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const apiError = err.error?.error;
      if (typeof apiError === 'string' && apiError.trim().length > 0) {
        return apiError;
      }
      if (err.status === 409) {
        return 'La sala ya se encuentra reservada en ese horario.';
      }
    }
    return 'Ocurrió un error al guardar la reserva. Inténtalo de nuevo.';
  }
}
