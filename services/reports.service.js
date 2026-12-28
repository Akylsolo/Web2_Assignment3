import { reportsRepository } from '../models/reports.repository.js';
import { ValidationError } from './errors.js';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseDateParam(value, fieldName) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return { value: '' };
  }
  const trimmed = String(value).trim();
  if (!ISO_DATE_PATTERN.test(trimmed) || Number.isNaN(new Date(`${trimmed}T00:00:00Z`).getTime())) {
    return { value: '', error: `${fieldName} must be a valid date (YYYY-MM-DD).` };
  }
  return { value: trimmed };
}

export function createReportsService(repo = reportsRepository) {
  return {
    async getRoomRevenueReport(query = {}) {
      const errors = {};
      const fromCheck = parseDateParam(query.from, 'from');
      const toCheck = parseDateParam(query.to, 'to');

      if (fromCheck.error) errors.from = fromCheck.error;
      if (toCheck.error) errors.to = toCheck.error;

      if (!errors.from && !errors.to && fromCheck.value && toCheck.value && fromCheck.value > toCheck.value) {
        errors.to = '"to" date must be on or after "from" date.';
      }

      if (Object.keys(errors).length > 0) {
        throw new ValidationError('Invalid report date range.', errors);
      }

      return repo.getRoomRevenueReport({
        from: fromCheck.value,
        to: toCheck.value,
      });
    },
  };
}

export const reportsService = createReportsService();
