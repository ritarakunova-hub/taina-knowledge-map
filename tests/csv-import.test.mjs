import test from 'node:test';
import assert from 'node:assert/strict';
import {createCsv} from '../src/csv.ts';
import {parseCsvProject} from '../src/csv-import.ts';
import {validProject} from '../src/integrity.ts';

const project = {
  schemaVersion: 2,
  id: 'p-1',
  company: {name: 'Северный сервис', industry: 'Сервис', teamSize: '24', departments: 'Операции', ownerName: 'Ирина'},
  scenario: 'team',
  diagnostic: {},
  owners: [{id: 'o1', name: 'Ирина Смирнова'}],
  processes: [{id: 'p1', name: 'Приём заявки', owner: 'o1'}],
  sources: [{id: 's1', name: 'Регламент', owner: 'o1', process: 'p1'}],
  documents: [],
  gaps: [],
  aiTests: [],
  tasks: [],
  changes: [],
  verificationConfirmed: true,
  updatedAt: '2026-12-09T10:00:00.000Z',
};

test('CSV round-trip restores company, rows and name-based links', () => {
  const csv = createCsv(project);
  const restored = parseCsvProject(csv, project);
  assert.equal(restored.company.name, 'Северный сервис');
  assert.equal(restored.owners.length, 1);
  assert.equal(restored.processes.length, 1);
  assert.equal(restored.sources.length, 1);
  assert.equal(restored.sources[0].owner, restored.owners[0].id);
  assert.equal(restored.sources[0].process, restored.processes[0].id);
  assert.equal(validProject(restored), true);
});

test('CSV import rejects a table without sections', () => {
  assert.throws(() => parseCsvProject('name;value\na;b', project));
});
