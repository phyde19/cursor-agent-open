import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';

interface NotebookCell {
  cell_type: 'code' | 'markdown' | 'raw';
  source: string[];
  metadata?: Record<string, any>;
  outputs?: any[];
  execution_count?: number | null;
}

interface Notebook {
  cells: NotebookCell[];
  metadata?: Record<string, any>;
  nbformat: number;
  nbformat_minor: number;
}

function languageToCellType(language: string): 'code' | 'markdown' | 'raw' {
  switch (language) {
    case 'markdown': return 'markdown';
    case 'raw': return 'raw';
    default: return 'code';
  }
}

function sourceToLines(source: string): string[] {
  if (!source) return [''];
  const lines = source.split('\n');
  return lines.map((line, i) => (i < lines.length - 1 ? line + '\n' : line));
}

export async function handleEditNotebook(input: Record<string, any>, workspacePath: string): Promise<string> {
  const notebookPath = resolve(workspacePath, input.target_notebook);
  const cellIdx: number = input.cell_idx;
  const isNewCell: boolean = input.is_new_cell;
  const cellLanguage: string = input.cell_language ?? 'python';
  const oldString: string = input.old_string ?? '';
  const newString: string = input.new_string;

  if (typeof newString !== 'string') {
    throw new Error('new_string is required');
  }

  let notebook: Notebook;

  if (isNewCell && cellIdx === 0) {
    try {
      const content = await readFile(notebookPath, 'utf-8');
      notebook = JSON.parse(content);
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        notebook = {
          cells: [],
          metadata: {
            kernelspec: {
              display_name: 'Python 3',
              language: 'python',
              name: 'python3',
            },
          },
          nbformat: 4,
          nbformat_minor: 5,
        };
      } else {
        throw err;
      }
    }
  } else {
    let content: string;
    try {
      content = await readFile(notebookPath, 'utf-8');
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        throw new Error(`Notebook not found: ${notebookPath}`);
      }
      throw err;
    }

    try {
      notebook = JSON.parse(content);
    } catch {
      throw new Error(`Invalid notebook JSON: ${notebookPath}`);
    }
  }

  if (!Array.isArray(notebook.cells)) {
    notebook.cells = [];
  }

  if (isNewCell) {
    const newCell: NotebookCell = {
      cell_type: languageToCellType(cellLanguage),
      source: sourceToLines(newString),
      metadata: {},
    };
    if (newCell.cell_type === 'code') {
      newCell.outputs = [];
      newCell.execution_count = null;
    }

    const insertIdx = Math.min(cellIdx, notebook.cells.length);
    notebook.cells.splice(insertIdx, 0, newCell);

    await mkdir(dirname(notebookPath), { recursive: true });
    await writeFile(notebookPath, JSON.stringify(notebook, null, 1), 'utf-8');

    return `Inserted new ${cellLanguage} cell at index ${insertIdx} in ${notebookPath}`;
  }

  if (cellIdx < 0 || cellIdx >= notebook.cells.length) {
    throw new Error(
      `Cell index ${cellIdx} out of range. Notebook has ${notebook.cells.length} cells (0-${notebook.cells.length - 1}).`
    );
  }

  const cell = notebook.cells[cellIdx];
  const cellSource = cell.source.join('');

  if (oldString && !cellSource.includes(oldString)) {
    throw new Error(
      `old_string not found in cell ${cellIdx}. Make sure the string matches exactly.`
    );
  }

  if (oldString) {
    const newSource = cellSource.replace(oldString, newString);
    cell.source = sourceToLines(newSource);
  } else {
    cell.source = sourceToLines(newString);
  }

  await writeFile(notebookPath, JSON.stringify(notebook, null, 1), 'utf-8');

  return `Successfully edited cell ${cellIdx} in ${notebookPath}`;
}
