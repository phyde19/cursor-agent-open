import { readFile, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.svg']);
const BINARY_EXTENSIONS = new Set([
  '.exe', '.dll', '.so', '.dylib', '.bin', '.dat', '.zip', '.tar', '.gz',
  '.7z', '.rar', '.pdf', '.woff', '.woff2', '.ttf', '.eot', '.mp3',
  '.mp4', '.avi', '.mov', '.wav', '.o', '.a', '.class', '.pyc',
]);

const MAX_CHARS = 100_000;

function formatLineNumber(num: number): string {
  return String(num).padStart(6, ' ');
}

export async function handleRead(input: Record<string, any>, workspacePath: string): Promise<string> {
  const filePath = resolve(workspacePath, input.path);
  const ext = extname(filePath).toLowerCase();

  if (IMAGE_EXTENSIONS.has(ext)) {
    return `[Image file: ${filePath}]`;
  }

  if (BINARY_EXTENSIONS.has(ext)) {
    throw new Error(`Cannot read binary file: ${filePath}`);
  }

  let fileStat;
  try {
    fileStat = await stat(filePath);
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      throw new Error(`File not found: ${filePath}`);
    }
    if (err.code === 'EACCES') {
      throw new Error(`Permission denied: ${filePath}`);
    }
    throw err;
  }

  if (fileStat.isDirectory()) {
    throw new Error(`Path is a directory, not a file: ${filePath}`);
  }

  let content: string;
  try {
    content = await readFile(filePath, 'utf-8');
  } catch (err: any) {
    if (err.code === 'EACCES') {
      throw new Error(`Permission denied: ${filePath}`);
    }
    throw err;
  }

  if (content.includes('\0')) {
    throw new Error(`File appears to be binary: ${filePath}`);
  }

  const lines = content.split('\n');
  const offset: number = input.offset ?? 1;
  const limit: number | undefined = input.limit;

  let startLine: number;
  if (offset < 0) {
    startLine = Math.max(1, lines.length + offset + 1);
  } else {
    startLine = Math.max(1, offset);
  }

  const endLine = limit !== undefined
    ? Math.min(lines.length, startLine + limit - 1)
    : lines.length;

  if (!limit && content.length > MAX_CHARS) {
    throw new Error(
      `File is too large (${content.length} characters, ${lines.length} lines). ` +
      `Use offset and limit parameters to read a portion. For example: offset=1, limit=200`
    );
  }

  const selectedLines = lines.slice(startLine - 1, endLine);
  const formatted = selectedLines.map(
    (line, i) => `${formatLineNumber(startLine + i)}|${line}`
  ).join('\n');

  if (formatted.length === 0) {
    return 'File is empty.';
  }

  return formatted;
}
