import type { FilterCondition } from '../../types/conditions';

export const ACTIVITY_JUMP_FIELD = 'createdAt';

const JUMP_OPERATOR = 'lt';

// Reads the jump point out of a feed's saved context: the instant of its createdAt-before condition, or none
export function activityJumpOf(conditions: FilterCondition[]): string | null {
  const condition = conditions.find((existing) => existing.field === ACTIVITY_JUMP_FIELD);
  if (condition === undefined) return null;
  if (condition.operator !== JUMP_OPERATOR || typeof condition.value !== 'string') return null;
  if (Number.isNaN(Date.parse(condition.value))) return null;
  return condition.value;
}

// Returns the saved condition of a jump point, or null to clear it and follow the latest
export function activityJumpCondition(jump: string | null): FilterCondition | null {
  if (jump === null) return null;
  return { field: ACTIVITY_JUMP_FIELD, operator: JUMP_OPERATOR, value: jump };
}

// Returns a feed's saved conditions other than its jump point: the filters the calendar counts by
export function activityFilterConditionsOf(conditions: FilterCondition[]): FilterCondition[] {
  return conditions.filter((condition) => condition.field !== ACTIVITY_JUMP_FIELD);
}
