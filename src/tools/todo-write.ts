interface TodoItem {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
}

const todoStore: Map<string, TodoItem> = new Map();

export function getTodos(): TodoItem[] {
  return [...todoStore.values()];
}

function formatStatus(status: string): string {
  switch (status) {
    case 'pending': return '[ ]';
    case 'in_progress': return '[~]';
    case 'completed': return '[x]';
    case 'cancelled': return '[-]';
    default: return '[ ]';
  }
}

export async function handleTodoWrite(input: Record<string, any>, _workspacePath: string): Promise<string> {
  const todos: TodoItem[] = input.todos;
  const merge: boolean = input.merge ?? false;

  if (!Array.isArray(todos) || todos.length === 0) {
    throw new Error('todos must be a non-empty array');
  }

  if (!merge) {
    todoStore.clear();
  }

  for (const todo of todos) {
    if (!todo.id) continue;

    if (merge && todoStore.has(todo.id)) {
      const existing = todoStore.get(todo.id)!;
      todoStore.set(todo.id, {
        id: todo.id,
        content: todo.content ?? existing.content,
        status: todo.status ?? existing.status,
      });
    } else {
      todoStore.set(todo.id, {
        id: todo.id,
        content: todo.content,
        status: todo.status ?? 'pending',
      });
    }
  }

  const allTodos = getTodos();
  if (allTodos.length === 0) {
    return 'Todo list is empty.';
  }

  const formatted = allTodos
    .map((t) => `${formatStatus(t.status)} ${t.content} (id: ${t.id})`)
    .join('\n');

  return `Todo list (${allTodos.length} items):\n${formatted}`;
}
