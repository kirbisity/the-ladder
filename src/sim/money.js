// Money shared by both stages: interest on savings and debt, student loans,
// and the household's own costs (a partner, children, payment plans), which
// a student pays as well as a worker.

import { MONEY, SCHOOL } from '../config.js';
import { childCostPerYear, partnerTakeHome, partnerCostPerYear } from './family.js';

/**
 * A quarter's return on savings, or the interest on debt: student loans at
 * their own rate, any other debt at the credit rate.
 */
export function savingsReturns(game) {
  if (game.savings > 0) return game.savings * MONEY.returns[game.market] / 4;
  const loan = Math.min(game.studentLoan ?? 0, -game.savings);
  return (game.savings + loan) * MONEY.debtInterestPerQuarter - loan * SCHOOL.loanInterestPerQuarter;
}

/** This quarter's interest on the student-loan part of the debt. */
export function studentLoanInterest(game) {
  return Math.min(game.studentLoan ?? 0, Math.max(0, -game.savings)) * SCHOOL.loanInterestPerQuarter;
}

/**
 * Add new borrowing to the student loan, then hold it to the debt that is
 * left: whatever the savings have paid back is paid off.
 */
export function settleStudentLoan(game, added) {
  game.studentLoan = Math.min((game.studentLoan ?? 0) + added, Math.max(0, -game.savings));
}

/**
 * The household's committed costs beyond the person's own living, a year:
 * the family (partner and children) and any payment plans.
 */
export function householdCosts(game) {
  const family = childCostPerYear(game) + partnerCostPerYear(game);
  const plans = (game.paymentPlans ?? []).reduce((sum, plan) => sum + plan.perQuarter * 4, 0);
  return { family, plans, total: family + plans };
}

/**
 * Close a turn of the household: payment plans count down a turn, and a
 * working partner's take-home for the turn comes in.
 *
 * Returns:
 *   the partner's take-home this turn
 */
export function settleHousehold(game) {
  game.paymentPlans = (game.paymentPlans ?? []).map((plan) => ({ ...plan, quartersLeft: plan.quartersLeft - 1 }))
    .filter((plan) => plan.quartersLeft > 0);
  return partnerTakeHome(game) / 4;
}

export function formatMoney(amount) {
  const sign = amount < 0 ? '−' : '';
  const value = Math.abs(amount);
  if (value >= 1e6) return `${sign}$${(value / 1e6).toFixed(value >= 1e7 ? 1 : 2)}M`;
  if (value >= 1e3) return `${sign}$${Math.round(value / 1e3)}k`;
  return `${sign}$${Math.round(value)}`;
}
