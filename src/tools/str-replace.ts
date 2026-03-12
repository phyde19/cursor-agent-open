import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export async function handleStrReplace(input: Record<string, any>, workspacePath: string): Promise<string> {
  const filePath = resolve(workspacePath, input.path);
  const oldString: string = input.old_string;
  const newString: string = input.new_string;
  const replaceAll: boolean = input.replace_all ?? false;

  if (typeof oldString !== 'string' || typeof newString !== 'string') {
    throw new Error('old_string and new_string must be strings');
  }

  if (oldString === newString) {
    throw new Error('old_string and new_string must be different');
  }

  let content: string;
  try {
    content = await readFile(filePath, 'utf-8');
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      throw new Error(`File not found: ${filePath}`);
    }
    if (err.code === 'EACCES') {
      throw new Error(`Permission denied: ${filePath}`);
    }
    throw err;
  }

  if (!content.includes(oldString)) {
    throw new Error(
      `old_string not found in ${filePath}. Make sure the string matches exactly, ` +
      `including whitespace and indentation.`
    );
  }

  let replacementCount = 0;
  const occurrences = content.split(oldString).length - 1;

  if (!replaceAll && occurrences > 1) {
    throw new Error(
      `old_string appears ${occurrences} times in ${filePath}. ` +
      `Provide more surrounding context to make it unique, or set replace_all=true to replace all occurrences.`
    );
  }

  let newContent: string;
  if (replaceAll) {
    newContent = content.split(oldString).join(newString);
    replacementCount = occurrences;
  } else {
    const idx = content.indexOf(oldString);
    newContent = content.substring(0, idx) + newString + content.substring(idx + oldString.length);
    replacementCount = 1;
  }

  try {
    await writeFile(filePath, newContent, 'utf-8');
  } catch (err: any) {
    if (err.code === 'EACCES') {
      throw new Error(`Permission denied writing to: ${filePath}`);
    }
    throw err;
  }

  return `Successfully replaced ${replacementCount} occurrence${replacementCount > 1 ? 's' : ''} in ${filePath}`;
}
