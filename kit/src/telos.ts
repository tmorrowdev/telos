/** What the tools, the docs and the tests all ask of Telos: does it compile, and what did it become. */
import { compileTelos } from '../../core/telos.js';
import { validateProgram } from '../../core/validate.js';

export interface Problem {
  message: string;
  line?: number;
  /** The line it names, as written. */
  source?: string;
}
export type Check = { ok: true; summary: { title: string; memory: string[]; formulas: string[]; actions: string[]; roles: string[] } } | { ok: false; problems: Problem[] };

export function check(source: string): Check {
  const compiled = compileTelos(source);
  const checked = compiled.ok ? validateProgram(compiled.program) : compiled;
  if (!checked.ok) {
    const lines = source.split('\n');
    return {
      ok: false,
      problems: checked.errors.map((message: string) => {
        const line = Number(/^line (\d+)/.exec(message)?.[1]) || undefined;
        return { message, ...(line ? { line, source: lines[line - 1]?.trim() ?? '' } : {}) };
      }),
    };
  }
  const program = checked.program as Record<string, any>;
  const roles = new Set<string>();
  JSON.stringify(program.ui, (key, value) => {
    if (key === 'component' && typeof value === 'string') roles.add(value);
    return value;
  });
  // Names that start with _ and the message place are the compiler's own.
  const own = (names: string[]) => names.map((n) => n.replace(/^\//, '')).filter((n) => !/^_|^(error|busy|undoable)$/.test(n));
  return {
    ok: true,
    summary: {
      title: program.title,
      memory: own(Object.keys(program.state ?? {})),
      formulas: own(Object.keys(program.derived ?? {})),
      actions: (program.tools ?? []).map((t: any) => t.name),
      roles: [...roles].sort(),
    },
  };
}
