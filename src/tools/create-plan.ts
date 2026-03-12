import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';

interface PlanTodo {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
}

export async function handleCreatePlan(input: Record<string, any>, workspacePath: string): Promise<string> {
  const name: string = input.name ?? 'plan';
  const overview: string = input.overview ?? '';
  const planContent: string = input.plan;
  const todos: PlanTodo[] = input.todos ?? [];

  if (!planContent || typeof planContent !== 'string') {
    throw new Error('plan content must be a non-empty string');
  }

  const plansDir = resolve(workspacePath, '.cursor', 'plans');
  await mkdir(plansDir, { recursive: true });

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${slug}-${timestamp}.md`;
  const filePath = join(plansDir, filename);

  const todoYaml = todos.length > 0
    ? `todos:\n${todos.map((t) =>
        `  - id: "${t.id}"\n    content: "${t.content.replace(/"/g, '\\"')}"\n    status: "${t.status}"`
      ).join('\n')}\n`
    : '';

  const content = [
    '---',
    `name: "${name.replace(/"/g, '\\"')}"`,
    overview ? `overview: "${overview.replace(/"/g, '\\"')}"` : '',
    todoYaml,
    '---',
    '',
    planContent,
    '',
  ].filter(Boolean).join('\n');

  await writeFile(filePath, content, 'utf-8');

  return `Plan created at ${filePath}`;
}
