import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateExpenseRule } from '../public/engines/expense-rules.js';
import { calculateActivityTaxBasis } from '../public/engines/activity-tax.js';

test('home supplies apply 30 percent to the home-workspace proportion', () => {
  const result = calculateExpenseRule({category:'utilities',amount:100,homePartiallyAffected:true,homeTotalArea:100,homeWorkArea:20},{period:'monthly'});
  assert.equal(result.annualAmount,72);
  assert.equal(result.rule,'home-supplies');
});

test('home supplies allow a proven alternative percentage', () => {
  const result = calculateExpenseRule({category:'telecom',amount:100,homePartiallyAffected:true,homeTotalArea:100,homeWorkArea:20,homeProvenOverride:true,homeProvenPercentage:40},{period:'annual'});
  assert.equal(result.annualAmount,40);
});

test('home supplies reject invalid affected area', () => {
  const result = calculateExpenseRule({category:'utilities',amount:100,homePartiallyAffected:true,homeTotalArea:50,homeWorkArea:60},{period:'annual'});
  assert.equal(result.status,'pending');
});

test('owner meals apply Spanish daily limit only with all required conditions', () => {
  const result = calculateExpenseRule({category:'owner-meals',amount:500,mealDays:10,mealElectronicPayment:true,mealRestaurant:true,mealAway:true},{period:'annual'});
  assert.equal(result.annualAmount,266.7);
});

test('owner meals apply foreign overnight limit', () => {
  const result = calculateExpenseRule({category:'owner-meals',amount:1000,mealDays:2,mealElectronicPayment:true,mealRestaurant:true,mealAway:true,mealAbroad:true,mealOvernight:true},{period:'annual'});
  assert.equal(result.annualAmount,182.7);
});

test('owner meals remain pending if electronic payment or travel conditions are missing', () => {
  const result = calculateExpenseRule({category:'owner-meals',amount:50,mealDays:1,mealRestaurant:true,mealAway:true},{period:'annual'});
  assert.equal(result.status,'pending');
});

test('health insurance cap is 500 per eligible person and 1500 for disability', () => {
  const result = calculateExpenseRule({category:'insurance',amount:3000,healthInsurance:true,healthEligibleFamily:true,healthPersons:3,healthDisabledPersons:1},{period:'annual'});
  assert.equal(result.annualAmount,2500);
});

test('health insurance does not apply when covered family relationship is not confirmed', () => {
  const result = calculateExpenseRule({category:'insurance',amount:500,healthInsurance:true,healthEligibleFamily:false,healthPersons:1,healthDisabledPersons:0},{period:'annual'});
  assert.equal(result.status,'pending');
});

test('vehicle use is not presumed deductible for mixed-use tourism vehicles', () => {
  const result = calculateExpenseRule({category:'vehicle',amount:1000,vehicleException:'mixed',businessUse:50},{period:'annual'});
  assert.equal(result.status,'pending');
});

test('vehicle expense requires exclusive use or a confirmed legal exception', () => {
  const pending = calculateExpenseRule({category:'vehicle',amount:1000,vehicleException:'unknown'},{period:'annual'});
  const accepted = calculateExpenseRule({category:'vehicle',amount:1000,vehicleException:'exclusive',businessUse:80},{period:'annual'});
  assert.equal(pending.annualAmount,0);
  assert.equal(accepted.annualAmount,1000);
});

test('assisted expense rules flow into activity tax basis only after expense confirmation', () => {
  const common = {mode:'full',period:'annual',incomes:[{category:'services',amount:20000,taxable:true}],expenses:[{category:'utilities',amount:1000,status:'confirmed',businessUse:100,homePartiallyAffected:true,homeTotalArea:100,homeWorkArea:20}]};
  const result = calculateActivityTaxBasis(common);
  assert.equal(result.annualDeductibleExpenses,60);
  assert.equal(result.activityNetBeforeDifficultExpenses,19940);
  const pending = calculateActivityTaxBasis({...common,expenses:[{...common.expenses[0],status:'pending'}]});
  assert.equal(pending.annualDeductibleExpenses,0);
});
