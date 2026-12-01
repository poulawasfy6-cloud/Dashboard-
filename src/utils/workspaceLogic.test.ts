import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODEL_PROFILES,
  buildThinkingContext,
  computeWorkspaceMetrics,
  filterSessions,
  formatBytes,
  formatDuration,
  parseGeminiErrorResponse,
  validatePromptInput,
  type MediaSessionItem,
} from './workspaceLogic';

const SAMPLE_SESSIONS: MediaSessionItem[] = [
  {
    id: 's1',
    title: 'تسجيل صوتي لجرد الأساور',
    kind: 'audio',
    model: 'gemini-3.5-transcribe',
    createdAt: '2026-11-30T10:00:00Z',
    durationSec: 120,
    summary: 'جرد أساور الذهب المصري عيار ٢١',
    content: 'تم فحص ١٢ سواراً.',
    tags: ['جرد'],
  },
  {
    id: 's2',
    title: 'فيديو فحص أقفال الإيطالي',
    kind: 'video',
    model: 'gemini-4-neon',
    createdAt: '2026-11-30T11:00:00Z',
    durationSec: 60,
    summary: 'مراجعة أقفال ١٨ قيراط',
    content: 'جودة التلميع ممتازة.',
    tags: ['إيطالي'],
  },
];

test('MODEL_PROFILES includes all required Gemini models', () => {
  const ids = MODEL_PROFILES.map((m) => m.id);
  assert.deepEqual(ids, [
    'gemini-3.1-flash-lite',
    'gemini-4-hydrogen',
    'gemini-4-neon',
    'gemini-4-carbon',
  ]);
});

test('filterSessions filters by kind and search query accurately', () => {
  const onlyVideo = filterSessions(SAMPLE_SESSIONS, '', 'video');
  assert.equal(onlyVideo.length, 1);
  assert.equal(onlyVideo[0].id, 's2');

  const searchTerm = filterSessions(SAMPLE_SESSIONS, 'مصري', 'all');
  assert.equal(searchTerm.length, 1);
  assert.equal(searchTerm[0].id, 's1');
});

test('computeWorkspaceMetrics aggregates counts and durations', () => {
  const metrics = computeWorkspaceMetrics(SAMPLE_SESSIONS);
  assert.equal(metrics.totalSessions, 2);
  assert.equal(metrics.audioCount, 1);
  assert.equal(metrics.videoCount, 1);
  assert.equal(metrics.totalDurationSec, 180);
});

test('formatDuration and formatBytes handle edge values cleanly', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatBytes(2048), '2.0 KB');
});

test('validatePromptInput rejects empty or oversized prompts', () => {
  assert.equal(validatePromptInput('   ').valid, false);
  assert.deepEqual(validatePromptInput('  تحليل الأرباح  '), {
    valid: true,
    trimmed: 'تحليل الأرباح',
  });
  assert.equal(validatePromptInput('أ'.repeat(50), 10).valid, false);
});

test('buildThinkingContext attaches selected session contexts cleanly', () => {
  const withContext = buildThinkingContext('قيّم الهوامش', [SAMPLE_SESSIONS[0]]);
  assert.ok(withContext.includes('تسجيل صوتي لجرد الأساور'));
  assert.ok(withContext.includes('قيّم الهوامش'));
});

test('parseGeminiErrorResponse maps 429 and 403 errors to actionable Arabic messages', () => {
  const quotaMsg = parseGeminiErrorResponse(429, { error: 'RESOURCE_EXHAUSTED' });
  assert.ok(quotaMsg.includes('Settings > Secrets'));
  const authMsg = parseGeminiErrorResponse(403, { error: 'PERMISSION_DENIED' });
  assert.ok(authMsg.includes('403'));
});
