import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateActivityTaxBasis } from '../public/engines/activity-tax.js';

test('quick mode annualises confirmed deductible expenses and RETA separately', () => {
  const result = calculateActivityTaxBasis({mode:'quick',period:'monthly',income:5000,totalExpenses:1000,deductibleExpenses:800,retaPaid:350,withholding:500});
  assert.equal(result.annualIncome,60000);
  assert.equal(result.annualDeductibleExpenses,9600);
  assert.equal(result.annualRetaPaid,4200);
  assert.equal(result.activityNetBeforeDifficultExpenses,46200);
  assert.equal(result.annualWithholding,6000);
});

test('full mode includes only user-marked income and confirmed expenses', () => {
  const result = calculateActivityTaxBasis({mode:'full',period:'annual',incomes:[
    {category:'services',amount:30000,taxable:true,withholding:4500},
    {category:'grants',amount:2000,taxable:false},
    {category:'funds',amount:1000,taxable:true}
  ],expenses:[
    {category:'professional-services',amount:1000,status:'confirmed',businessUse:100},
    {category:'telecom',amount:500,status:'confirmed',businessUse:50},
    {category:'software',amount:300,status:'potential',businessUse:100},
    {category:'non-deductible',amount:250,status:'confirmed',businessUse:100},
    {category:'depreciation',amount:100,status:'confirmed',businessUse:100},
    {category:'owner-social-security',amount:3000,status:'confirmed',businessUse:100}
  ],assets:[{annualAmortization:1200,businessUse:50,taxValidated:true},{annualAmortization:500,taxValidated:false}]});
  assert.equal(result.annualIncome,30000);
  assert.equal(result.annualDeductibleExpenses,1850);
  assert.equal(result.annualRetaPaid,3000);
  assert.equal(result.annualAmortization,600);
  assert.equal(result.activityNetBeforeDifficultExpenses,25150);
  assert.equal(result.annualWithholding,4500);
  assert.equal(result.excludedIncome,3000);
  assert.equal(result.excludedExpenses,900);
});

test('quick mode rejects deductible expenses above total activity expenses', () => {
  assert.throws(() => calculateActivityTaxBasis({mode:'quick',period:'annual',income:10000,totalExpenses:100,deductibleExpenses:200,retaPaid:0}), /no pueden superar/);
});

test('full mode annualises monthly entries but keeps amortisation annual', () => {
  const result = calculateActivityTaxBasis({mode:'full',period:'monthly',incomes:[{category:'services',amount:2000,taxable:true}],expenses:[{category:'rent',amount:100,status:'confirmed',businessUse:100}],assets:[{annualAmortization:600,taxValidated:true}]});
  assert.equal(result.annualIncome,24000);
  assert.equal(result.annualDeductibleExpenses,1800);
  assert.equal(result.activityNetBeforeDifficultExpenses,22200);
});

test('RETA is not double counted between dedicated field and expense catalogue', () => {
  assert.throws(() => calculateActivityTaxBasis({mode:'full',period:'annual',retaPaid:3000,expenses:[{category:'owner-social-security',amount:3000,status:'confirmed'}]}), /duplicarlas/);
});

test('invalid professional-use percentages are rejected', () => {
  assert.throws(() => calculateActivityTaxBasis({mode:'full',period:'annual',expenses:[{category:'rent',amount:100,status:'confirmed',businessUse:101}]}), /entre 0 y 100/);
});
