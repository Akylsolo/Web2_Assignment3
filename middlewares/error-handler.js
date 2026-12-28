import {
  BadGatewayError,
  ConflictError,
  GatewayTimeoutError,
  NotFoundError,
  ValidationError,
} from '../services/errors.js';
import {
  ROOM_STATUSES,
  ROOM_STATUS_LABELS,
  ROOM_TYPES,
  ROOM_TYPE_LABELS,
  roomSchema,
} from '../lib/room-schema.js';

const STATUS_TITLES = {
  400: 'Bad Request',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  504: 'Gateway Timeout',
};

const ERROR_CODES = {
  400: 'ValidationError',
  404: 'NotFound',
  409: 'Conflict',
  500: 'InternalServerError',
  502: 'BadGateway',
  504: 'GatewayTimeout',
};

/**
 * Maps PostgreSQL SQLSTATE error codes to safe client HTTP status codes and messages.
 * Raw database error details are NEVER exposed to the client.
 * @param {any} err
 * @returns {{ statusCode: number, message: string } | null}
 */
function mapPostgresError(err) {
  if (!err || typeof err.code !== 'string') {
    return null;
  }

  switch (err.code) {
    case '23505': // unique_violation
      return {
        statusCode: 409,
        message: 'A record with this unique value already exists.',
      };

    case '23503': { // foreign_key_violation
      const isDelete =
        typeof err.message === 'string' &&
        (err.message.toLowerCase().includes('delete') ||
          err.message.toLowerCase().includes('still referenced'));
      if (isDelete) {
        return {
          statusCode: 409,
          message: 'Cannot delete this record because related records depend on it.',
        };
      }
      return {
        statusCode: 400,
        message: 'Referenced record does not exist.',
      };
    }

    case '23514': // check_violation
      return {
        statusCode: 400,
        message: 'One or more values violate database constraints.',
      };

    case '22P02': // invalid_text_representation (e.g., malformed UUID)
      return {
        statusCode: 400,
        message: 'Invalid identifier or input syntax.',
      };

    default:
      return null;
  }
}

/**
 * Maps domain errors and PostgreSQL errors to HTTP status codes.
 */
function resolveErrorResponse(err) {
  if (err instanceof ValidationError) {
    return { statusCode: 400, message: err.message, details: err.details };
  }
  if (err instanceof NotFoundError) {
    return { statusCode: 404, message: err.message };
  }
  if (err instanceof ConflictError) {
    return { statusCode: 409, message: err.message, details: err.details };
  }
  if (err instanceof BadGatewayError) {
    return { statusCode: 502, message: err.message };
  }
  if (err instanceof GatewayTimeoutError) {
    return { statusCode: 504, message: err.message };
  }

  const pgMapped = mapPostgresError(err);
  if (pgMapped) {
    // Log raw DB error on the server only; never expose to clients.
    console.error(`[DB ${err.code}]`, err.message, err.detail || '');
    return pgMapped;
  }

  if (err && [400, 404, 409, 502, 504].includes(err.statusCode)) {
    return { statusCode: err.statusCode, message: err.message };
  }

  return {
    statusCode: 500,
    message: 'An unexpected server error occurred. Please try again later.',
  };
}

/**
 * Central Express 5 error-handling middleware (must keep 4 parameters).
 * Sends JSON for /api/* routes and rendered EJS pages for HTML routes.
 */
export function errorHandler(err, req, res, _next) {
  const { statusCode, message, details } = resolveErrorResponse(err);
  const isApi = req.originalUrl.startsWith('/api/');

  if (statusCode === 500) {
    console.error(err?.stack || err);
  }

  if (isApi) {
    const body = {
      error: ERROR_CODES[statusCode] || 'InternalServerError',
      message: message || STATUS_TITLES[statusCode],
    };
    if (details && Object.keys(details).length > 0) {
      body.details = details;
    }
    res.status(statusCode).json(body);
    return;
  }

  // Re-render the room form with entered values and error messages on POST 400 / 409
  const isRoomFormPost =
    (statusCode === 400 || statusCode === 409) &&
    req.method === 'POST' &&
    (req.path === '/rooms' || /^\/rooms\/[^/]+$/.test(req.path));

  if (isRoomFormPost) {
    const isEdit = Boolean(req.item);
    const errors =
      details && Object.keys(details).length > 0
        ? details
        : { form: message };

    res.status(statusCode).render('rooms/form', {
      pageTitle: isEdit ? `Edit ${req.item.roomNumber} — Validation Error` : 'New Room — Validation Error',
      mode: isEdit ? 'edit' : 'create',
      action: isEdit ? `/rooms/${req.item.id}` : '/rooms',
      room: { ...(req.item || {}), ...(req.body || {}) },
      errors,
      formError: message,
      schema: roomSchema,
      roomTypes: ROOM_TYPES,
      roomStatuses: ROOM_STATUSES,
      roomTypeLabels: ROOM_TYPE_LABELS,
      roomStatusLabels: ROOM_STATUS_LABELS,
    });
    return;
  }

  // Re-render the calculator view with 400 errors on invalid calculator query input
  if (statusCode === 400 && req.path === '/calculator') {
    res.status(400).render('calculator', {
      pageTitle: 'Validation Error — Booking Cost Calculator',
      values: {
        hourlyRate: req.query.hourlyRate ?? '',
        startTime: req.query.startTime ?? '',
        endTime: req.query.endTime ?? '',
        memberType: req.query.memberType ?? '',
        equipment: req.query.equipment ?? '',
      },
      errors: details || { form: message },
      result: null,
      recentHistory: [],
    });
    return;
  }

  res.status(statusCode).render('error', {
    pageTitle: `${statusCode} ${STATUS_TITLES[statusCode] || 'Error'}`,
    statusCode,
    title: STATUS_TITLES[statusCode] || 'Error',
    message: message || STATUS_TITLES[statusCode],
  });
}
