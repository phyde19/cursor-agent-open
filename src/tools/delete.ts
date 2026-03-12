import { unlink, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

export async function handleDelete(input: Record<string, any>, workspacePath: string): Promise<string> {
  const filePath = resolve(workspacePath, input.path);

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) {
      return `Cannot delete directory: ${filePath}. Use shell to remove directories.`;
    }
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      return `File does not exist: ${filePath}`;
    }
    if (err.code === 'EACCES') {
      return `Permission denied: ${filePath}`;
    }
    return `Error checking file: ${err.message}`;
  }

  try {
    await unlink(filePath);
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      return `File does not exist: ${filePath}`;
    }
    if (err.code === 'EACCES') {
      return `Permission denied: ${filePath}`;
    }
    if (err.code === 'EBUSY') {
      return `File is busy: ${filePath}`;
    }
    return `Error deleting file: ${err.message}`;
  }

  return `Successfully deleted ${filePath}`;
}
