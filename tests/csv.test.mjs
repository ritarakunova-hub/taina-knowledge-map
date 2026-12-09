import test from 'node:test';
import assert from 'node:assert/strict';
import {createCsv} from '../src/csv.ts';

test('CSV export quotes cells and neutralizes spreadsheet formulas', () => {
  const project = {sources: [
    {id: 's1', name: '=HYPERLINK("https://bad.example","click")', type: 'Документ', location: '  +SUM(1,1)', owner: '', process: '', status: '-1'},
    {id: 's2', name: '@command', type: 'Документ', location: '\t=1+1', owner: '', process: '', status: 'Открыта'}
  ]};
  const csv = createCsv(project);
  assert.match(csv, /"'=HYPERLINK\(""https:\/\/bad\.example"",""click""\)"/);
  assert.match(csv, /"'  \+SUM\(1,1\)"/);
  assert.match(csv, /"'-1"/);
  assert.match(csv, /"'@command"/);
  assert.match(csv, /"'\t=1\+1"/);
});

test('CSV includes the company card and readable names instead of UUIDs', () => {
  const project = {
    company: {name: 'Северный сервис', industry: 'Обслуживание', teamSize: '24', departments: 'Операции', ownerName: 'Ирина'},
    scenario: 'team',
    verificationConfirmed: false,
    updatedAt: '2026-12-09T10:00:00.000Z',
    owners: [{id: 'o1', name: 'Ирина Смирнова'}],
    processes: [{id: 'p1', name: 'Приём заявки'}],
    documents: [],
    gaps: [],
    aiTests: [],
    tasks: [],
    sources: [{id: 's1', name: 'Регламент', owner: 'o1', process: 'p1'}],
  };
  const csv = createCsv(project);
  assert.match(csv, /"company"/);
  assert.match(csv, /"Северный сервис"/);
  assert.match(csv, /"Ирина Смирнова"/);
  assert.match(csv, /"Приём заявки"/);
});
