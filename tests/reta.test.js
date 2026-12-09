import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReta, retaTables } from '../public/engines/reta.js';

test('2026 RETA table has 3 reduced and 12 general brackets plus the published maximum base',()=>{
  assert.equal(retaTables[2026].brackets.length,15);
  assert.equal(retaTables[2026].maximumBase,5101.20);
});
test('individual ordinary regime uses the 7% generic expense reduction',()=>{
  const r=calculateReta({year:2026,taxableNetAnnual:50400,retaPaidAnnual:4200,activeMonths:12,genericExpenseRate:7,provisionalBase:1732.03});
  assert.equal(r.monthlyBeforeGeneric,4550);
  assert.equal(r.monthlyNet,4231.5);
  assert.equal(r.bracketId,'general-11');
  assert.equal(r.totalRate,31.5);
  assert.equal(r.finalMonthlyQuota,545.59);
});
test('base chosen below the bracket minimum is adjusted and flagged for regularisation',()=>{
  const r=calculateReta({year:2026,taxableNetAnnual:50400,retaPaidAnnual:4200,activeMonths:12,genericExpenseRate:7,provisionalBase:1500});
  assert.equal(r.finalBase,1732.03);
  assert.ok(r.estimatedRegularisation>0);
});
test('base chosen within the bracket remains unchanged',()=>{
  const r=calculateReta({year:2026,taxableNetAnnual:30000,retaPaidAnnual:3000,activeMonths:12,genericExpenseRate:7,provisionalBase:1500});
  assert.equal(r.bracketId,'general-7');
  assert.equal(r.finalBase,1500);
  assert.equal(r.estimatedRegularisation,0);
});
test('3% generic expense rate is available for qualifying cases',()=>{
  const r=calculateReta({year:2026,taxableNetAnnual:30000,retaPaidAnnual:3000,activeMonths:12,genericExpenseRate:3,provisionalBase:1200});
  assert.equal(r.genericExpenseRate,3);
  assert.equal(r.monthlyNet,2667.5);
});
test('2027 returns pending rather than reusing 2026 parameters',()=>{
  assert.equal(calculateReta({year:2027,taxableNetAnnual:30000,provisionalBase:1000}).status,'pending');
});
test('invalid active months, generic rate and base are rejected',()=>{
  const base={year:2026,taxableNetAnnual:30000,retaPaidAnnual:0,activeMonths:12,genericExpenseRate:7,provisionalBase:1000};
  assert.throws(()=>calculateReta({...base,activeMonths:13}),RangeError);
  assert.throws(()=>calculateReta({...base,genericExpenseRate:5}),RangeError);
  assert.throws(()=>calculateReta({...base,provisionalBase:100}),RangeError);
});

import { calculateActivityTaxBasis } from '../public/engines/activity-tax.js';

test('RETA bracket uses fiscal expenses confirmed, not all cash expenses in detailed mode', () => {
  const basis = calculateActivityTaxBasis({mode:'full',period:'annual',incomes:[{category:'services',amount:10000,taxable:true}],expenses:[
    {category:'professional-services',amount:1000,status:'confirmed',businessUse:100},
    {category:'other',amount:5000,status:'pending',businessUse:100},
    {category:'owner-social-security',amount:2000,status:'confirmed',businessUse:100}
  ]});
  assert.equal(basis.activityNetBeforeDifficultExpenses,7000);
  const result = calculateReta({year:2026,taxableNetAnnual:basis.activityNetBeforeDifficultExpenses,retaPaidAnnual:basis.annualRetaPaid,activeMonths:12,genericExpenseRate:7,provisionalBase:950.98});
  assert.equal(result.monthlyNet,697.5);
  assert.equal(result.bracketId,'reduced-2');
});
