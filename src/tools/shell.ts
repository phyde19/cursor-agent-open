import { spawn } from 'node:child_process';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';

const TERMINALS_DIR = '.cursor-agent/terminals';

export async function handleShell(input: Record<string, any>, workspacePath: string): Promise<string> {
  const command: string = input.command;
  const cwd = input.working_directory
    ? resolve(workspacePath, input.working_directory)
    : workspacePath;
  const blockUntilMs: number = input.block_until_ms ?? 30000;

  if (!command || typeof command !== 'string') {
    throw new Error('command must be a non-empty string');
  }

  return new Promise<string>(async (resolvePromise, rejectPromise) => {
    const startTime = Date.now();
    let stdout = '';
    let stderr = '';
    let finished = false;
    let timedOut = false;

    const child = spawn(command, {
      shell: '/bin/bash',
      cwd,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (data: Buffer) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data: Buffer) => {
      stderr += data.toString();
    });

    const timeout = blockUntilMs > 0
      ? setTimeout(async () => {
          if (finished) return;
          timedOut = true;

          const termDir = resolve(workspacePath, TERMINALS_DIR);
          await mkdir(termDir, { recursive: true });

          const termId = randomUUID().slice(0, 8);
          const termFile = join(termDir, `${termId}.txt`);
          const pid = child.pid ?? 0;

          const writeTerminal = async () => {
            const header = [
              '---',
              `pid: ${pid}`,
              `cwd: ${cwd}`,
              `last_command: ${command}`,
              `running_for_ms: ${Date.now() - startTime}`,
              '---',
              '',
            ].join('\n');
            await writeFile(termFile, header + stdout + stderr, 'utf-8');
          };

          await writeTerminal();

          child.stdout.on('data', () => writeTerminal());
          child.stderr.on('data', () => writeTerminal());

          child.on('exit', async (code) => {
            const elapsed = Date.now() - startTime;
            const footer = `\n\n---\nexit_code: ${code ?? 1}\nelapsed_ms: ${elapsed}\n---\n`;
            await writeFile(termFile, (await import('node:fs/promises').then(fs => fs.readFile(termFile, 'utf-8'))) + footer, 'utf-8');
          });

          resolvePromise(
            `Command was backgrounded after ${blockUntilMs}ms.\n` +
            `PID: ${pid}\n` +
            `Terminal file: ${termFile}\n\n` +
            `Partial output so far:\n\`\`\`\n${(stdout + stderr).slice(0, 2000)}\n\`\`\``
          );
        }, blockUntilMs)
      : null;

    if (blockUntilMs === 0) {
      const termDir = resolve(workspacePath, TERMINALS_DIR);
      await mkdir(termDir, { recursive: true });

      const termId = randomUUID().slice(0, 8);
      const termFile = join(termDir, `${termId}.txt`);
      const pid = child.pid ?? 0;

      const writeTerminal = async () => {
        const header = [
          '---',
          `pid: ${pid}`,
          `cwd: ${cwd}`,
          `last_command: ${command}`,
          `running_for_ms: ${Date.now() - startTime}`,
          '---',
          '',
        ].join('\n');
        await writeFile(termFile, header + stdout + stderr, 'utf-8');
      };

      await writeTerminal();

      child.stdout.on('data', () => writeTerminal());
      child.stderr.on('data', () => writeTerminal());

      child.on('exit', async (code) => {
        const elapsed = Date.now() - startTime;
        const footer = `\n\n---\nexit_code: ${code ?? 1}\nelapsed_ms: ${elapsed}\n---\n`;
        const current = await import('node:fs/promises').then(fs => fs.readFile(termFile, 'utf-8'));
        await writeFile(termFile, current + footer, 'utf-8');
      });

      resolvePromise(
        `Command started in background.\n` +
        `PID: ${pid}\n` +
        `Terminal file: ${termFile}`
      );
      return;
    }

    child.on('error', (err) => {
      finished = true;
      if (timeout) clearTimeout(timeout);
      rejectPromise(new Error(`Failed to spawn command: ${err.message}`));
    });

    child.on('exit', (code) => {
      if (timedOut) return;
      finished = true;
      if (timeout) clearTimeout(timeout);

      const elapsed = Date.now() - startTime;
      const exitCode = code ?? 1;
      const output = (stdout + stderr).trimEnd();

      resolvePromise(
        `Exit code: ${exitCode}\n\n` +
        `Command output:\n\`\`\`\n${output}\n\`\`\`\n` +
        `Command completed in ${elapsed} ms.`
      );
    });
  });
}
