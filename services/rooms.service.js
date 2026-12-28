import {
  ROOM_SORT_FIELDS,
  ROOM_TYPES,
  SORT_ORDERS,
} from '../lib/room-schema.js';
import { roomsRepository } from '../models/rooms.repository.js';
import { ConflictError, NotFoundError, ValidationError } from './errors.js';

const DEFAULT_PAGE_LIMIT = 6;
const MAX_PAGE_LIMIT = 50;

function parsePositiveInt(rawValue, fieldName, defaultValue, maxValue) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return { value: defaultValue };
  }

  const trimmed = String(rawValue).trim();
  if (!/^\d+$/.test(trimmed)) {
    return { value: defaultValue, error: `${fieldName} must be a positive integer.` };
  }

  const parsed = Number(trimmed);
  if (parsed < 1 || parsed > maxValue) {
    return {
      value: defaultValue,
      error: `${fieldName} must be between 1 and ${maxValue}.`,
    };
  }

  return { value: parsed };
}

/**
 * Rooms service backed by PostgreSQL repository.
 * Preserves A2 signatures so controllers and EJS views keep working cleanly.
 */
export function createRoomsService(repo = roomsRepository) {
  return {
    async listRooms(query = {}) {
      const errors = {};

      const q = typeof query.q === 'string' ? query.q.trim() : '';
      const roomType = typeof query.roomType === 'string' ? query.roomType.trim() : '';
      const sort =
        typeof query.sort === 'string' && query.sort.trim() !== ''
          ? query.sort.trim()
          : 'createdAt';
      const order =
        typeof query.order === 'string' && query.order.trim() !== ''
          ? query.order.trim()
          : 'desc';

      if (roomType !== '' && !ROOM_TYPES.includes(roomType)) {
        errors.roomType = `Invalid roomType "${roomType}". Allowed: ${ROOM_TYPES.join(', ')}.`;
      }

      if (!ROOM_SORT_FIELDS.includes(sort)) {
        errors.sort = `Invalid sort field "${sort}". Allowed: ${ROOM_SORT_FIELDS.join(', ')}.`;
      }

      if (!SORT_ORDERS.includes(order)) {
        errors.order = `Invalid sort order "${order}". Allowed: ${SORT_ORDERS.join(', ')}.`;
      }

      const pageCheck = parsePositiveInt(query.page, 'page', 1, 10000);
      if (pageCheck.error) {
        errors.page = pageCheck.error;
      }

      const limitCheck = parsePositiveInt(
        query.limit,
        'limit',
        DEFAULT_PAGE_LIMIT,
        MAX_PAGE_LIMIT
      );
      if (limitCheck.error) {
        errors.limit = limitCheck.error;
      }

      if (Object.keys(errors).length > 0) {
        throw new ValidationError('Invalid query parameters.', errors);
      }

      const limit = limitCheck.value;
      const requestedPage = pageCheck.value;
      const offset = (requestedPage - 1) * limit;

      const { items, total } = await repo.findAll({
        q,
        roomType,
        sort,
        order,
        limit,
        offset,
      });

      const totalPages = Math.max(1, Math.ceil(total / limit));
      const page = Math.min(requestedPage, totalPages);

      return {
        allFiltered: items,
        items,
        total,
        page,
        limit,
        totalPages,
        filters: { q, roomType, sort, order },
      };
    },

    async getRoomById(id) {
      const room = await repo.findById(id);
      if (!room) {
        throw new NotFoundError(`Room with id "${id}" was not found.`);
      }
      return room;
    },

    async getRoomByIdWithBookings(id) {
      const room = await repo.findByIdWithBookings(id);
      if (!room) {
        throw new NotFoundError(`Room with id "${id}" was not found.`);
      }
      return room;
    },

    async createRoom(data) {
      const existing = await repo.findByRoomNumber(data.roomNumber.trim());
      if (existing) {
        throw new ConflictError(
          `Room number "${data.roomNumber}" is already assigned to "${existing.name}".`,
          {
            roomNumber: `Room number "${data.roomNumber}" already exists. Choose a unique room number.`,
          }
        );
      }

      return repo.create({
        roomNumber: data.roomNumber.trim(),
        name: data.name.trim(),
        roomType: data.roomType,
        status: data.status,
        capacity: data.capacity,
        hourlyRate: data.hourlyRate,
        floor: data.floor,
        availableFrom: data.availableFrom,
        city: (data.city || 'Astana').trim(),
        amenities: (data.amenities || '').trim(),
        description: (data.description || '').trim(),
      });
    },

    async updateRoom(id, data) {
      const current = await repo.findById(id);
      if (!current) {
        throw new NotFoundError(`Room with id "${id}" was not found.`);
      }

      const duplicate = await repo.findByRoomNumber(data.roomNumber.trim());
      if (duplicate && duplicate.id !== id) {
        throw new ConflictError(
          `Room number "${data.roomNumber}" is already assigned to "${duplicate.name}".`,
          {
            roomNumber: `Room number "${data.roomNumber}" already exists. Choose a unique room number.`,
          }
        );
      }

      return repo.update(id, {
        roomNumber: data.roomNumber.trim(),
        name: data.name.trim(),
        roomType: data.roomType,
        status: data.status,
        capacity: data.capacity,
        hourlyRate: data.hourlyRate,
        floor: data.floor,
        availableFrom: data.availableFrom,
        city: (data.city || current.city || 'Astana').trim(),
        amenities: (data.amenities || '').trim(),
        description: (data.description || '').trim(),
      });
    },

    async deleteRoom(id) {
      const removed = await repo.remove(id);
      if (!removed) {
        throw new NotFoundError(`Room with id "${id}" was not found.`);
      }
      return removed;
    },
  };
}

export const roomsService = createRoomsService();
