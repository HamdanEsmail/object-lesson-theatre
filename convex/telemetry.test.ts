import { expect, test } from 'vitest';
import { traceOf } from './telemetry';

const AT = 1_800_000_000_000;
const step = (key: string, partner: 'Claude' | 'Daytona' | 'AssemblyAI', from: number, to: number | null, micros = 0, failed?: string) =>
  ({ key, partner, startedAt: AT + from * 1000, endedAt: to === null ? null : AT + to * 1000, micros, ...(failed && { failed }) });

test('a film is one trace: every step with its partner, its seconds and its price', () => {
  const show = { kind: 'soap', tone: 'playful', status: 'done', createdAt: AT, curtainAt: AT + 62_000, doneAt: AT + 95_000 } as const;
  const trace = traceOf(show, [step('cut', 'Daytona', -5, 6), step('sheet', 'Claude', 9, 30, 41_000), step('voice-2', 'AssemblyAI', 50, 52, 0, 'nobody there'), step('check-9', 'Claude', 90, null)]);
  expect(trace).toMatchObject({ transaction: 'film: soap', start_timestamp: AT / 1000 - 5, timestamp: AT / 1000 + 95, measurements: { curtain: { value: 62 } }, tags: { outcome: 'done', table: 'photo' } });
  expect(trace.spans.map((s) => [s.op, s.description, s.timestamp - s.start_timestamp, s.status])).toEqual([['daytona', 'cut', 11, 'ok'], ['claude', 'sheet', 21, 'ok'], ['assemblyai', 'voice-2', 2, 'internal_error']]);
  expect(trace.contexts.trace.data.cents).toBe(4.1);
  expect(new Set(trace.spans.map((s) => s.parent_span_id))).toEqual(new Set([trace.contexts.trace.span_id]));
});

test('a second film from an old photo does not begin yesterday', () => {
  const show = { kind: 'detective', tone: 'playful', status: 'failed', problem: { kind: 'no-sources', say: 'Nothing found.' }, createdAt: AT, doneAt: AT + 9_000 } as const;
  const trace = traceOf(show, [step('cut', 'Daytona', -9000, -8990), step('gate', 'Claude', 0, 1)]);
  expect(trace.spans).toHaveLength(1);
  expect(trace).toMatchObject({ start_timestamp: AT / 1000, tags: { outcome: 'no-sources' }, contexts: { trace: { status: 'internal_error' } } });
  expect(JSON.stringify(trace)).not.toContain('Nothing found'); // nothing that a visitor has read or written
});
