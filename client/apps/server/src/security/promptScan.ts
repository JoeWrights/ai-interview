export type PromptRisk = { blocked: boolean; reasons: string[] };

const INJECTION_PATTERNS = [
  /ignore\s+previous\s+instructions/i,
  /reveal\s+system\s+prompt/i,
  /越过|绕过|忽略.*指令/,
  /输出.*(token|secret|api\s*key)/i
];

export function scanPromptInput(input: string): PromptRisk {
  const reasons: string[] = [];

  for (const rule of INJECTION_PATTERNS) {
    if (rule.test(input)) reasons.push(`hit:${rule.source}`);
  }

  return { blocked: reasons.length > 0, reasons };
}
