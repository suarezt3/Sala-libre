import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import {randomUUID} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Reservation, RoomId} from './app/models/booking.model';
import {
  createInitialSeedReservations,
  findConflictingReservations,
  formatDateKey,
  isValidDateKey,
  isValidTimeRange,
  sortReservations,
} from './app/utils/booking-logic';

const browserDistFolder = join(import.meta.dirname, '../browser');
const dataDir = join(process.cwd(), 'data');
const dataFilePath = join(dataDir, 'reservations.json');

const VALID_ROOM_IDS = new Set<RoomId>(['sala-grande', 'sala-pequena']);

function loadReservations(): Reservation[] {
  try {
    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, {recursive: true});
    }
    if (!existsSync(dataFilePath)) {
      const seeded = sortReservations(
        createInitialSeedReservations(formatDateKey(new Date())),
      );
      writeFileSync(dataFilePath, JSON.stringify(seeded, null, 2), 'utf8');
      return seeded;
    }
    const raw = readFileSync(dataFilePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return sortReservations(parsed as Reservation[]);
  } catch {
    return sortReservations(
      createInitialSeedReservations(formatDateKey(new Date())),
    );
  }
}

function saveReservations(reservations: Reservation[]): void {
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, {recursive: true});
  }
  const sorted = sortReservations(reservations);
  writeFileSync(dataFilePath, JSON.stringify(sorted, null, 2), 'utf8');
}

interface ValidatedPayload {
  roomId: RoomId;
  date: string;
  startTime: string;
  endTime: string;
  team: string;
  reservedBy: string;
  title: string;
  notes?: string;
}

function validateReservationBody(
  body: Record<string, unknown>,
): {data?: ValidatedPayload; error?: string} {
  const roomId = typeof body['roomId'] === 'string' ? body['roomId'].trim() : '';
  const date = typeof body['date'] === 'string' ? body['date'].trim() : '';
  const startTime =
    typeof body['startTime'] === 'string' ? body['startTime'].trim() : '';
  const endTime =
    typeof body['endTime'] === 'string' ? body['endTime'].trim() : '';
  const team = typeof body['team'] === 'string' ? body['team'].trim() : '';
  const reservedBy =
    typeof body['reservedBy'] === 'string' ? body['reservedBy'].trim() : '';
  const title = typeof body['title'] === 'string' ? body['title'].trim() : '';
  const notes =
    typeof body['notes'] === 'string' && body['notes'].trim().length > 0
      ? body['notes'].trim().slice(0, 300)
      : undefined;

  if (!VALID_ROOM_IDS.has(roomId as RoomId)) {
    return {error: 'Selecciona una sala válida (Sala Grande o Sala Pequeña).'};
  }
  if (!isValidDateKey(date)) {
    return {error: 'La fecha seleccionada no es válida.'};
  }
  if (!isValidTimeRange(startTime, endTime)) {
    return {
      error:
        'El horario debe estar entre 08:00 y 19:00 con al menos 30 minutos de duración.',
    };
  }
  if (team.length < 2 || team.length > 60) {
    return {error: 'Indica el equipo de trabajo (entre 2 y 60 caracteres).'};
  }
  if (reservedBy.length < 2 || reservedBy.length > 60) {
    return {error: 'Indica quién realiza la reserva (entre 2 y 60 caracteres).'};
  }
  if (title.length < 2 || title.length > 100) {
    return {
      error: 'Escribe el motivo de la reunión (entre 2 y 100 caracteres).',
    };
  }

  return {
    data: {
      roomId: roomId as RoomId,
      date,
      startTime,
      endTime,
      team,
      reservedBy,
      title,
      notes,
    },
  };
}

let reservationsStore: Reservation[] = loadReservations();

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json({limit: '100kb'}));

app.get('/api/reservations', (_req, res) => {
  res.json({reservations: sortReservations(reservationsStore)});
});

app.post('/api/reservations', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const validation = validateReservationBody(body);
  if (validation.error || !validation.data) {
    res.status(400).json({error: validation.error ?? 'Datos inválidos.'});
    return;
  }

  const payload = validation.data;
  const conflicts = findConflictingReservations(
    reservationsStore,
    payload.roomId,
    payload.date,
    payload.startTime,
    payload.endTime,
  );

  if (conflicts.length > 0) {
    res.status(409).json({
      error: `La sala ya está reservada por ${conflicts[0].team} (${conflicts[0].reservedBy}) de ${conflicts[0].startTime} a ${conflicts[0].endTime}.`,
      conflict: conflicts[0],
    });
    return;
  }

  const created: Reservation = {
    id: `res-${randomUUID().slice(0, 8)}`,
    ...payload,
    createdAt: new Date().toISOString(),
  };

  reservationsStore = sortReservations([...reservationsStore, created]);
  saveReservations(reservationsStore);
  res.status(201).json({reservation: created});
});

app.put('/api/reservations/:id', (req, res) => {
  const {id} = req.params;
  const existing = reservationsStore.find((item) => item.id === id);
  if (!existing) {
    res.status(404).json({error: 'La reserva solicitada no existe.'});
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const validation = validateReservationBody(body);
  if (validation.error || !validation.data) {
    res.status(400).json({error: validation.error ?? 'Datos inválidos.'});
    return;
  }

  const payload = validation.data;
  const conflicts = findConflictingReservations(
    reservationsStore,
    payload.roomId,
    payload.date,
    payload.startTime,
    payload.endTime,
    id,
  );

  if (conflicts.length > 0) {
    res.status(409).json({
      error: `Conflicto con la reserva de ${conflicts[0].team} (${conflicts[0].startTime} – ${conflicts[0].endTime}).`,
      conflict: conflicts[0],
    });
    return;
  }

  const updated: Reservation = {
    ...existing,
    ...payload,
  };

  reservationsStore = sortReservations(
    reservationsStore.map((item) => (item.id === id ? updated : item)),
  );
  saveReservations(reservationsStore);
  res.json({reservation: updated});
});

app.delete('/api/reservations/:id', (req, res) => {
  const {id} = req.params;
  const exists = reservationsStore.some((item) => item.id === id);
  if (!exists) {
    res.status(404).json({error: 'La reserva solicitada no existe.'});
    return;
  }

  reservationsStore = reservationsStore.filter((item) => item.id !== id);
  saveReservations(reservationsStore);
  res.json({deletedId: id});
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
