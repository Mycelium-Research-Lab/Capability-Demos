const PLAN_MISSING_COLUMNS = [
  'PlanCoordinator',
  'ExecutiveSummary',
  'UpdatedByEmail'
];

const ACTION_MISSING_COLUMNS = [
  'ProjectCode',
  'Description',
  'FederalShareUsd',
  'PercentComplete',
  'LeadAgency',
  'CreatedByEmail'
];

/**
 * Builds an insert-blocked preview row for each accepted plan and action.
 * @param {{ plans?: Array<{ legacyId: string }>, actions?: Array<{ legacyId: string }> }} result
 */
export function insertPreview(result) {
  const plans = (result?.plans || []).map((plan) => ({
    legacyId: plan.legacyId,
    table: 'CountyPlans',
    insert: false,
    missing: [...PLAN_MISSING_COLUMNS]
  }));

  const actions = (result?.actions || []).map((action) => ({
    legacyId: action.legacyId,
    table: 'MitigationProjects',
    insert: false,
    missing: [...ACTION_MISSING_COLUMNS]
  }));

  return [...plans, ...actions];
}
