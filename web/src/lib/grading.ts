import type { StudyQuestion } from '../types';

export function normalizeBlankText(raw: string): string {
  return raw
    .trim()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[，,、。.;；:：!！?？“”"'‘’（）()《》<>【】\[\]—\-·]/g, '')
    .toLowerCase();
}

export function gradeBlankInputs(question: StudyQuestion, inputs: string[]): {
  allCorrect: boolean;
  slotResults: boolean[];
} {
  const standards =
    question.blanks && question.blanks.length > 0
      ? question.blanks
      : question.answer.split('|').map((s) => s.trim());

  const slotResults = standards.map((std, idx) => {
    const userVal = normalizeBlankText(inputs[idx] || '');
    if (!userVal) return false;
    const accepted = [std, ...(question.accepted_answers?.[idx] || [])].map(normalizeBlankText);
    return accepted.includes(userVal);
  });

  return {
    allCorrect: slotResults.length > 0 && slotResults.every(Boolean),
    slotResults,
  };
}

export function getTypeLabel(type: StudyQuestion['type']): string {
  switch (type) {
    case 'single':
      return '单选题';
    case 'indefinite':
      return '五选不定项';
    case 'tf':
      return '判断题';
    case 'blank':
      return '填空题';
  }
}

export function getSourceMeta(source: StudyQuestion['source']): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (source) {
    case 'exam_real':
      return { label: '去年期末真题', bg: 'var(--accent-soft)', fg: 'var(--accent)' };
    case 'rain_classroom':
      return { label: '雨课堂原题', bg: 'var(--amber-soft)', fg: 'var(--amber)' };
    case 'gdut_past':
      return { label: '广工历年真题', bg: 'var(--danger-soft)', fg: 'var(--danger)' };
    default:
      return { label: '2023教材精编', bg: 'var(--logic-blue-soft)', fg: 'var(--logic-blue)' };
  }
}
