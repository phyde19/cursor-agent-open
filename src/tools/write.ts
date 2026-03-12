import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';

export async function handleWrite(input: Record<string, any>, workspacePath: string): Promise<string> {
  const filePath = resolve(workspacePath, input.path);
  const contents: string = input.contents;

  if (typeof contents !== 'string') {
    throw new Error('contents must be a string');
  }

  await mkdir(dirname(filePath), { recursive: true });

  try {
    await writeFile(filePath, contents, 'utf-8');
  } catch (err: any) {
    if (err.code === 'EACCES') {
      throw new Error(`Permission denied: ${filePath}`);
    }
    throw err;
  }

  return `Successfully wrote to ${filePath}`;
}
