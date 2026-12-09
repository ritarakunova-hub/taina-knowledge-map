import type {Project, Row} from './model';

const SECTIONS = ['owners', 'processes', 'sources', 'documents', 'gaps', 'aiTests', 'tasks'] as const;

/** Простой RFC4180-парсер для таблицы, которую отдаёт наш экспорт (; и кавычки). */
function parseTable(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const clean = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i];
    if (quoted) {
      if (char === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ';') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((items) => items.some((item) => item.trim() !== ''));
}

const id = () => crypto.randomUUID();

/**
 * Возвращает проект из CSV-экспорта. Компания и метаданные берутся из строк
 * company/meta, списки — из разделов; имена ответственных и процессов
 * сопоставляются с записями по названию.
 */
export function parseCsvProject(text: string, fallback: Project): Project {
  const table = parseTable(text);
  if (table.length < 2) throw new Error('В файле нет строк с данными.');
  const header = table[0].map((item) => item.trim());
  if (!header.includes('section')) {
    throw new Error('Нет колонки section: это не таблица Knowledge Map.');
  }

  const records = table.slice(1).map((cells) => {
    const row: Record<string, string> = {};
    header.forEach((column, index) => {
      row[column] = cells[index] ?? '';
    });
    return row;
  });

  const project: Project = {
    ...fallback,
    company: { ...fallback.company },
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
  };

  for (const section of SECTIONS) {
    (project[section] as Row[]) = records
      .filter((row) => (row.section || '').trim() === section && (row.name || '').trim() !== '')
      .map((row) => {
        const result: Row = { id: (row.id || '').trim() || id(), name: row.name.trim() };
        for (const [key, value] of Object.entries(row)) {
          if (['section', 'id', 'name'].includes(key)) continue;
          if (value !== '') result[key] = value;
        }
        return result;
      });
  }

  const companyRow = records.find((row) => (row.section || '').trim() === 'company');
  if (companyRow) {
    project.company = {
      name: companyRow.name || '',
      industry: companyRow.industry || '',
      teamSize: companyRow.teamSize || '',
      departments: companyRow.departments || '',
      ownerName: companyRow.ownerName || '',
    };
  }

  const metaRow = records.find((row) => (row.section || '').trim() === 'meta');
  if (metaRow) {
    if (metaRow.scenario) project.scenario = metaRow.scenario;
    project.verificationConfirmed = metaRow.verificationConfirmed === 'true';
  }

  // Имена из таблицы → ID записей.
  const byName = (list: Row[]) => new Map(list.map((row) => [String(row.name).trim().toLowerCase(), row.id]));
  const owners = byName(project.owners);
  const processes = byName(project.processes);
  const sources = byName(project.sources);
  const documents = byName(project.documents);
  const maps: Record<string, Map<string, string>> = { owner: owners, process: processes, source: sources, document: documents };
  for (const section of SECTIONS) {
    for (const row of project[section] as Row[]) {
      for (const [field, map] of Object.entries(maps)) {
        const value = row[field];
        if (typeof value === 'string' && value.trim()) {
          row[field] = map.get(value.trim().toLowerCase()) || '';
        }
      }
    }
  }

  return project;
}
