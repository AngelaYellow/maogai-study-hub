import type {
  ChapterDetail,
  CrossTopicsResponse,
  NodeStudyState,
  OverviewResponse,
  QuestionProgress,
  QuestionType,
  StudyBookmark,
  StudyQuestion,
} from '../types';

const QUEUE_KEY = 'maogai_offline_attempt_queue_v1';

interface AttemptRequest {
  question_id: string;
  chapter_id: string;
  node_id: string;
  q_type: QuestionType;
  mode: 'study' | 'practice' | 'weakness' | 'exam';
  user_answer: string;
  is_correct: boolean;
  duration_ms?: number;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export async function flushOfflineQueue(): Promise<number> {
  const raw = localStorage.getItem(QUEUE_KEY);
  if (!raw) return 0;
  const items: AttemptRequest[] = JSON.parse(raw);
  if (!items.length) return 0;
  const remaining: AttemptRequest[] = [];
  let flushed = 0;
  for (const item of items) {
    try {
      await fetchJson('api/attempts', {
        method: 'POST',
        body: JSON.stringify(item),
      });
      flushed += 1;
    } catch {
      remaining.push(item);
    }
  }
  if (remaining.length) {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  } else {
    localStorage.removeItem(QUEUE_KEY);
  }
  return flushed;
}

export async function getOverview(): Promise<OverviewResponse> {
  await flushOfflineQueue().catch(() => 0);
  return fetchJson<OverviewResponse>('api/overview');
}

export async function getChapterDetail(chapterId: string): Promise<ChapterDetail> {
  return fetchJson<ChapterDetail>(`api/chapters/${chapterId}`);
}

export async function getTopics(): Promise<CrossTopicsResponse> {
  return fetchJson<CrossTopicsResponse>('api/topics');
}

export async function submitAttempt(
  payload: AttemptRequest
): Promise<{ ok: boolean; synced: boolean; progress?: QuestionProgress }> {
  try {
    const res = await fetchJson<{ ok: boolean; progress: QuestionProgress }>('api/attempts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { ok: true, synced: true, progress: res.progress };
  } catch {
    const raw = localStorage.getItem(QUEUE_KEY);
    const items: AttemptRequest[] = raw ? JSON.parse(raw) : [];
    items.push(payload);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
    return { ok: true, synced: false };
  }
}

export async function toggleStar(payload: {
  question_id: string;
  chapter_id: string;
  q_type: QuestionType;
  node_id: string;
  starred: boolean;
}): Promise<{ ok: boolean; starred: boolean }> {
  return fetchJson('api/star', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveNodeState(
  nodeId: string,
  payload: { chapter_id: string; cloze_mastered: number; user_note: string }
): Promise<{ ok: boolean; state: NodeStudyState }> {
  return fetchJson(`api/nodes/${nodeId}/state`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveMockExam(payload: {
  title: string;
  chapter_scope: string;
  total_questions: number;
  correct_count: number;
  score: number;
  max_score: number;
  duration_sec: number;
  breakdown: Record<string, { total: number; correct: number }>;
  wrong_ids: string[];
}): Promise<{ ok: boolean; id: number; created_at: string }> {
  return fetchJson('api/mock-exams', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface FullBankResponse {
  total: number;
  chapter_titles: Record<string, string>;
  node_titles: Record<string, string>;
  questions: StudyQuestion[];
}

export async function getFullBank(): Promise<FullBankResponse> {
  return fetchJson<FullBankResponse>('api/full-bank');
}

export async function exportBackup(): Promise<Record<string, unknown>> {
  return fetchJson<Record<string, unknown>>('api/backup/export');
}

const BOOKMARK_LOCAL_KEY = 'maogai_study_bookmark_v1';

export function readLocalBookmark(): StudyBookmark | null {
  try {
    const raw = localStorage.getItem(BOOKMARK_LOCAL_KEY);
    return raw ? (JSON.parse(raw) as StudyBookmark) : null;
  } catch {
    return null;
  }
}

export async function saveBookmark(payload: {
  tab: 'study' | 'practice';
  chapter_id: string;
  chapter_title: string;
  view_mode: 'overview' | 'node';
  node_id: string;
  node_title: string;
}): Promise<StudyBookmark> {
  const optimistic: StudyBookmark = {
    ...payload,
    updated_at: new Date().toISOString(),
  };
  try {
    localStorage.setItem(BOOKMARK_LOCAL_KEY, JSON.stringify(optimistic));
  } catch {
    // ignore storage quota errors
  }
  try {
    const res = await fetchJson<{ ok: boolean; bookmark: StudyBookmark }>('api/bookmark', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.bookmark) {
      localStorage.setItem(BOOKMARK_LOCAL_KEY, JSON.stringify(res.bookmark));
      return res.bookmark;
    }
  } catch {
    // fallback to local bookmark when offline
  }
  return optimistic;
}
