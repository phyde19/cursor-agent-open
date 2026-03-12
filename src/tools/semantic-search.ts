import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

// Real Cursor uses a local embeddings index (via repository indexing) to perform
// semantic search over code. This simplified implementation falls back to
// ripgrep-based keyword search, splitting the query into meaningful terms.

function extractKeyTerms(query: string): string[] {
  const stopWords = new Set([
    'how', 'does', 'what', 'where', 'when', 'why', 'is', 'are', 'was', 'were',
    'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'do', 'it', 'this', 'that', 'and', 'or', 'not', 'be', 'has', 'have',
    'can', 'will', 'should', 'would', 'could',
  ]);

  return query
    .toLowerCase()
    .replace(/[^a-z0-9_\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));
}

function rgSearch(term: string, cwd: string): Promise<string> {
  return new Promise((res) => {
    const child = spawn('rg', ['-n', '-i', '--max-count', '5', '--', term, cwd], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
    child.on('error', () => res(''));
    child.on('exit', () => res(stdout));
  });
}

export async function handleSemanticSearch(input: Record<string, any>, workspacePath: string): Promise<string> {
  const query: string = input.query;
  const targetDirs: string[] = input.target_directories ?? [];
  const numResults: number = input.num_results ?? 15;

  const terms = extractKeyTerms(query);
  if (terms.length === 0) {
    return 'Could not extract meaningful search terms from the query.';
  }

  const searchDir = targetDirs.length > 0
    ? resolve(workspacePath, targetDirs[0])
    : workspacePath;

  const allResults: Map<string, string[]> = new Map();

  for (const term of terms.slice(0, 5)) {
    const output = await rgSearch(term, searchDir);
    if (!output.trim()) continue;

    for (const line of output.split('\n')) {
      if (!line.trim()) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const filePart = line.substring(0, colonIdx);
      if (!allResults.has(filePart)) {
        allResults.set(filePart, []);
      }
      allResults.get(filePart)!.push(line);
    }
  }

  if (allResults.size === 0) {
    return `No results found for query: "${query}"\nSearch terms used: ${terms.join(', ')}`;
  }

  const sorted = [...allResults.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, numResults);

  const output = sorted.map(([file, lines]) => {
    const truncatedLines = lines.slice(0, 5).join('\n');
    return `${file} (${lines.length} matches):\n${truncatedLines}`;
  }).join('\n\n');

  return `Semantic search results for: "${query}"\n(Using keyword fallback — real Cursor uses embeddings)\n\n${output}`;
}
