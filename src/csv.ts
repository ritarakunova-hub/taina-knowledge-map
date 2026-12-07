import type {Project, Row} from './model';

const REFERENCE_FIELDS: Record<string, 'owners' | 'processes' | 'sources' | 'documents'> = {
  owner: 'owners',
  ownerId: 'owners',
  process: 'processes',
  processId: 'processes',
  source: 'sources',
  sourceId: 'sources',
  document: 'documents',
  documentId: 'documents',
};

/** Build a semicolon-delimited export safe to open in spreadsheet applications. */
export function createCsv(project: Project): string {
  const names: Record<string, Map<string, string>> = {
    owners: new Map((project.owners || []).map((row) => [row.id, row.name])),
    processes: new Map((project.processes || []).map((row) => [row.id, row.name])),
    sources: new Map((project.sources || []).map((row) => [row.id, row.name])),
    documents: new Map((project.documents || []).map((row) => [row.id, row.name])),
  };

  // UUID в таблице бесполезны для человека: показываем имена записей.
  const readable = (row: Row): Row => {
    const out: Row = { ...row };
    for (const [field, list] of Object.entries(REFERENCE_FIELDS)) {
      const value = out[field];
      if (typeof value === 'string' && value) {
        out[field] = names[list].get(value) || value;
      }
      if (Array.isArray(value)) {
        out[field] = value.map((id) => names[list].get(String(id)) || String(id));
      }
    }
    return out;
  };

  const company = project.company || { name: '', industry: '', teamSize: '', departments: '', ownerName: '' };
  const data: Record<string, unknown>[] = [
    {
      section: 'company',
      name: company.name,
      industry: company.industry,
      teamSize: company.teamSize,
      departments: company.departments,
      ownerName: company.ownerName,
    },
    {
      section: 'meta',
      scenario: project.scenario || '',
      verificationConfirmed: String(Boolean(project.verificationConfirmed)),
      updatedAt: project.updatedAt || '',
    },
    ...Object.entries(project)
      .filter(([, value]) => Array.isArray(value))
      .flatMap(([section, value]) =>
        (value as Row[]).map((row) => ({ section, ...readable(row) })),
      ),
  ];

  const columns = [...new Set(data.flatMap((row) => Object.keys(row)))];
  const cell = (value: unknown) => {
    let text = String(value ?? '');
    // Spreadsheet applications may execute cells beginning with formula markers.
    // Prefix an apostrophe even after leading whitespace/control characters.
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [
    columns.map(cell).join(';'),
    ...data.map((row) => columns.map((column) => cell(row[column])).join(';')),
  ].join('\r\n');
}
