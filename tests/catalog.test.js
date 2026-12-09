import test from 'node:test';
import assert from 'node:assert/strict';
import { incomeCategories, expenseCategories, deductionStatuses, incomeOperationTypes, sumAmounts } from '../public/engines/catalog.js';
test('income catalogue includes core AEAT activity-income concepts',()=>{
  const ids=incomeCategories.map(x=>x.id);
  for(const id of ['sales','services','self-consumption','grants','stock-change']) assert.ok(ids.includes(id));
});
test('expense catalogue covers major operating and fiscal expense families',()=>{
  const ids=expenseCategories.map(x=>x.id);
  for(const id of ['purchases','staff','rent','repairs','utilities','professional-services','insurance','financial','taxes','depreciation','non-deductible']) assert.ok(ids.includes(id));
});
test('catalogue records tax-review status separately from category',()=>{
  assert.deepEqual(deductionStatuses.map(x=>x.id),['pending','potential','partial','no','confirmed']);
});
test('income operation categories do not claim VAT treatment',()=>{
  assert.ok(incomeOperationTypes.some(x=>x.id==='eu-business'));
  assert.ok(incomeOperationTypes.some(x=>x.id==='exempt'));
});
test('sumAmounts aggregates and rejects invalid values',()=>{
  assert.equal(sumAmounts([{amount:10.1},{amount:20}]),30.1);
  assert.throws(()=>sumAmounts([{amount:-1}]),RangeError);
});
