import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProfile } from '../public/engines/profile.js';
const base = {profile:'individual',activity:'professional',territory:'common',region:'andalusia',irpfRegime:'direct-simplified',vatRegime:'general'};
test('territory common requires a selected autonomous community', () => {
  assert.equal(validateProfile({...base,region:''}).valid,false);
});
test('non-common territory does not accept a common-territory region', () => {
  assert.equal(validateProfile({...base,territory:'foral'}).valid,false);
});
test('profile validation does not claim legal eligibility', () => {
  const result = validateProfile(base);
  assert.equal(result.valid,true);
  assert.equal(result.legalEligibility,'not-verified');
  assert.ok(result.warnings.some(x=>x.includes('no está verificada')));
});
test('unsupported profile values are rejected', () => {
  assert.equal(validateProfile({...base,profile:'unknown'}).valid,false);
});
test('Canary Islands uses its IRPF regional scale and flags IGIC as pending', () => {
  const result = validateProfile({...base,territory:'canary',region:'canary'});
  assert.equal(result.valid,true);
  assert.ok(result.warnings.some(x=>x.includes('IGIC')));
});
test('foral territories remain explicitly flagged as requiring a separate tax engine', () => {
  const result = validateProfile({...base,territory:'foral',region:''});
  assert.ok(result.warnings.some(x=>x.includes('motor fiscal territorial específico')));
});
