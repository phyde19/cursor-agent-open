import { createInterface } from 'node:readline';

interface QuestionOption {
  id: string;
  label: string;
}

interface Question {
  id: string;
  prompt: string;
  options: QuestionOption[];
  allow_multiple?: boolean;
}

async function promptUser(question: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stderr,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

export async function handleAskQuestion(input: Record<string, any>, _workspacePath: string): Promise<string> {
  const questions: Question[] = input.questions;
  const title: string | undefined = input.title;

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error('questions must be a non-empty array');
  }

  if (!process.stdin.isTTY) {
    return 'No user input available (non-interactive mode).';
  }

  const answers: Array<{ question_id: string; selected_option_ids: string[] }> = [];

  if (title) {
    process.stderr.write(`\n${title}\n${'='.repeat(title.length)}\n\n`);
  }

  for (const q of questions) {
    process.stderr.write(`${q.prompt}\n`);
    q.options.forEach((opt, i) => {
      process.stderr.write(`  ${i + 1}. ${opt.label}\n`);
    });

    const hint = q.allow_multiple
      ? 'Enter numbers separated by commas: '
      : 'Enter number: ';

    const answer = await promptUser(hint);
    const indices = answer.split(',').map((s) => parseInt(s.trim(), 10) - 1);
    const selectedIds = indices
      .filter((i) => i >= 0 && i < q.options.length)
      .map((i) => q.options[i].id);

    if (selectedIds.length === 0 && q.options.length > 0) {
      selectedIds.push(q.options[0].id);
    }

    answers.push({ question_id: q.id, selected_option_ids: selectedIds });
  }

  return JSON.stringify({ answers }, null, 2);
}
