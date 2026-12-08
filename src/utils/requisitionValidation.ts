import { RequisitionType } from '../types';
import { toDateInput } from './formatDate';

export interface RequisitionDraftValues {
  requisition_type: RequisitionType;
  designation_id: string;
  skill_id: string;
  headcount: string;
  required_from: string;
  required_to: string;
}

export interface ProjectDateBounds {
  projectStartingDate?: string | null;
  projectEndingDate?: string | null;
}

export type RequisitionFieldErrors = Partial<
  Record<'project_id' | 'designation_id' | 'skill_id' | 'headcount' | 'required_from' | 'required_to', string>
>;

export function validateRequisitionFields(
  values: RequisitionDraftValues,
  bounds?: ProjectDateBounds,
): RequisitionFieldErrors {
  const errors: RequisitionFieldErrors = {};

  if (!values.designation_id) {
    errors.designation_id = 'Designation is required.';
  }

  if (!values.skill_id) {
    errors.skill_id = 'Skill is required.';
  }

  const headcountNum = Number(values.headcount);
  if (!values.headcount || !Number.isInteger(headcountNum) || headcountNum < 1) {
    errors.headcount = 'Headcount must be a whole number greater than 0.';
  }

  if (!values.required_from) {
    errors.required_from = 'Required from date is required.';
  }

  const projStart = bounds?.projectStartingDate ? toDateInput(bounds.projectStartingDate) : '';
  const projEnd = bounds?.projectEndingDate ? toDateInput(bounds.projectEndingDate) : '';

  if (values.required_from && projStart && values.required_from < projStart) {
    errors.required_from = `Must be on or after project starting date (${projStart}).`;
  }

  if (values.required_from && projEnd && values.required_from > projEnd) {
    errors.required_from = `Must be on or before project ending date (${projEnd}).`;
  }

  if (values.required_to) {
    if (values.required_from && values.required_to < values.required_from) {
      errors.required_to = 'Required to date cannot be before required from date.';
    } else if (projStart && values.required_to < projStart) {
      errors.required_to = `Must be on or after project starting date (${projStart}).`;
    } else if (projEnd && values.required_to > projEnd) {
      errors.required_to = `Must be on or before project ending date (${projEnd}).`;
    }
  }

  return errors;
}
