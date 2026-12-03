import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToDateKey,
  buildDayTimeline,
  buildWhatsAppSummary,
  createInitialSeedReservations,
  findConflictingReservations,
  findNextAvailableSlot,
  formatDurationLabel,
  getRoomLiveStatus,
  hasTimeOverlap,
  isValidDateKey,
  isValidTimeRange,
  minutesToTime,
  timeToMinutes,
} from './booking-logic';
import {Reservation} from '../models/booking.model';

const TODAY = '2026-12-02';
const TOMORROW = '2026-12-03';

test('time parsing and formatting round-trip accurately', () => {
  assert.equal(timeToMinutes('08:00'), 480);
  assert.equal(timeToMinutes('14:30'), 870);
  assert.equal(minutesToTime(660), '11:00');
  assert.equal(minutesToTime(930), '15:30');
  assert.equal(Number.isNaN(timeToMinutes('25:00')), true);
  assert.equal(formatDurationLabel('11:00', '12:00'), '1 hora');
  assert.equal(formatDurationLabel('09:00', '10:30'), '1 h 30 min');
  assert.equal(formatDurationLabel('16:00', '16:30'), '30 min');
});

test('time range validation enforces office bounds and minimum 30-min duration', () => {
  assert.equal(isValidTimeRange('08:00', '08:30'), true);
  assert.equal(isValidTimeRange('11:00', '12:00'), true);
  assert.equal(isValidTimeRange('12:00', '11:00'), false);
  assert.equal(isValidTimeRange('11:00', '11:00'), false);
  assert.equal(isValidTimeRange('07:30', '08:30'), false);
  assert.equal(isValidTimeRange('18:30', '19:30'), false);
  assert.equal(isValidDateKey('2026-12-02'), true);
  assert.equal(isValidDateKey('2026-02-30'), false);
});

test('overlap detection allows back-to-back bookings and catches intersections', () => {
  assert.equal(hasTimeOverlap('10:00', '11:00', '11:00', '12:00'), false);
  assert.equal(hasTimeOverlap('11:00', '12:00', '10:00', '11:00'), false);
  assert.equal(hasTimeOverlap('10:30', '11:30', '11:00', '12:00'), true);
  assert.equal(hasTimeOverlap('11:00', '12:00', '11:00', '12:00'), true);
  assert.equal(hasTimeOverlap('09:00', '13:00', '11:00', '12:00'), true);
});

test('findConflictingReservations filters by room, date, and ignoreId', () => {
  const reservations: Reservation[] = [
    {
      id: 'r1',
      roomId: 'sala-grande',
      date: TOMORROW,
      startTime: '11:00',
      endTime: '12:00',
      team: 'Marketing',
      reservedBy: 'Andrés',
      title: 'Campaña',
      createdAt: '2026-12-02T09:00:00.000Z',
    },
  ];

  assert.equal(
    findConflictingReservations(
      reservations,
      'sala-grande',
      TOMORROW,
      '11:30',
      '12:30',
    ).length,
    1,
  );
  // Different room has no conflict
  assert.equal(
    findConflictingReservations(
      reservations,
      'sala-pequena',
      TOMORROW,
      '11:00',
      '12:00',
    ).length,
    0,
  );
  // Ignoring self during edit yields no conflict
  assert.equal(
    findConflictingReservations(
      reservations,
      'sala-grande',
      TOMORROW,
      '11:00',
      '12:00',
      'r1',
    ).length,
    0,
  );
});

test('getRoomLiveStatus reflects occupied vs available now accurately', () => {
  const seeds = createInitialSeedReservations(TODAY);
  // At 09:30 today, Sala Grande is occupied (09:00 - 10:30)
  const occupiedStatus = getRoomLiveStatus(
    'sala-grande',
    seeds,
    TODAY,
    TODAY,
    9 * 60 + 30,
  );
  assert.equal(occupiedStatus.state, 'occupied');
  assert.equal(occupiedStatus.headline, 'Ocupada hasta las 10:30');
  assert.equal(occupiedStatus.currentReservation?.team, 'Desarrollo');

  // At 11:30 today, Sala Grande is available with next booking at 14:00
  const availableStatus = getRoomLiveStatus(
    'sala-grande',
    seeds,
    TODAY,
    TODAY,
    11 * 60 + 30,
  );
  assert.equal(availableStatus.state, 'available');
  assert.equal(availableStatus.headline, 'Disponible ahora');
  assert.equal(availableStatus.nextReservation?.startTime, '14:00');
});

test('findNextAvailableSlot skips occupied window and returns immediate free slot', () => {
  const seeds = createInitialSeedReservations(TODAY);
  const suggestion = findNextAvailableSlot(
    seeds,
    'sala-grande',
    TOMORROW,
    '11:00',
    60,
  );
  assert.deepEqual(suggestion, {
    date: TOMORROW,
    startTime: '12:00',
    endTime: '13:00',
  });
});

test('buildDayTimeline marks occupied hours and keeps free hours clickable', () => {
  const seeds = createInitialSeedReservations(TODAY);
  const timeline = buildDayTimeline(
    'sala-grande',
    TOMORROW,
    seeds,
    TODAY,
    10 * 60,
  );
  assert.equal(timeline.length, 11); // 08:00 to 19:00
  const slot11 = timeline.find((s) => s.startTime === '11:00');
  const slot12 = timeline.find((s) => s.startTime === '12:00');
  assert.equal(slot11?.status, 'occupied');
  assert.equal(slot11?.reservation?.team, 'Marketing');
  assert.equal(slot12?.status, 'free');
});

test('WhatsApp summary formats cleanly in Spanish', () => {
  const seeds = createInitialSeedReservations(TODAY);
  const tomorrowBooking = seeds.find((r) => r.date === TOMORROW && r.roomId === 'sala-grande');
  assert.ok(tomorrowBooking);
  const summary = buildWhatsAppSummary(tomorrowBooking, TODAY);
  assert.match(summary, /Sala Grande/);
  assert.match(summary, /11:00 – 12:00/);
  assert.match(summary, /Marketing/);
  assert.equal(addDaysToDateKey(TODAY, 1), TOMORROW);
});
