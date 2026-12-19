export type QuestionType = 'single' | 'indefinite' | 'tf' | 'blank';
export type QuestionSource = 'exam_real' | 'rain_classroom' | 'gdut_past' | 'authored_2023';
export type ProgressStatus = 'unseen' | 'weak' | 'learning' | 'mastered';

export interface ChapterSummary {
  id: string;
  num: number;
  short: string;
  title: string;
  pages: string;
  book_file: string;
  part: 'part1_mao' | 'part2_tese';
  part_label: string;
  module_group: string;
  macro_role: string;
  structured_ready: boolean;
  total_questions: number;
  single_total: number;
  indefinite_total: number;
  tf_total: number;
  blank_total: number;
  node_count: number;
  node_mastered_count: number;
  weak_count: number;
  learning_count: number;
  mastered_count: number;
  unseen_count: number;
  mastery_pct: number;
}

export interface BookMindmapNode {
  label: string;
  badge?: string;
  sublabel?: string;
  chapterId?: string;
  children?: BookMindmapNode[];
}

export interface MockExamRecord {
  id: number;
  title: string;
  chapter_scope: string;
  total_questions: number;
  correct_count: number;
  score: number;
  max_score: number;
  duration_sec: number;
  breakdown: Record<string, { total: number; correct: number }>;
  wrong_ids: string[];
  created_at: string;
}

export interface StudyBookmark {
  tab: 'study' | 'practice';
  chapter_id: string;
  chapter_title: string;
  view_mode: 'overview' | 'node';
  node_id: string;
  node_title: string;
  updated_at: string;
}

export interface OverviewResponse {
  summary: {
    total_chapters: number;
    ready_chapters: number;
    total_questions: number;
    single_total: number;
    indefinite_total: number;
    tf_total: number;
    blank_total: number;
    exam_real_total: number;
    rain_classroom_total: number;
    authored_2023_total: number;
    weak_count: number;
    learning_count: number;
    mastered_count: number;
    unseen_count: number;
    topics_total: number;
    attempts_today: number;
  };
  book_mindmap: BookMindmapNode | null;
  bookmark?: StudyBookmark | null;
  chapters: ChapterSummary[];
  recent_exams: MockExamRecord[];
}

export interface MindmapChild {
  node_id: string;
  title: string;
  pages: string;
  relation?: string;
  branches: string[];
}

export interface MindmapSection {
  section_id: string;
  stage: string;
  title: string;
  pages: string;
  children: MindmapChild[];
}

export interface DirectoryJudgment {
  id: string;
  subject: string;
  hats: string[];
  page_ref: string;
  node_id: string;
  remember: string;
  dont_confuse: string;
}

export interface SubMindmapNode {
  label: string;
  badge?: string;
  children?: SubMindmapNode[];
}

export interface TaggedKeyPoint {
  tag: string;
  text: string;
}

export interface KnowledgePointItem {
  kp_id: string;
  logic_step?: string;
  relation_note?: string;
  priority?: '必考重点' | '五选排比' | '考研雷区' | '高频考点' | '脉络理解' | string;
  kp_title: string;
  textbook_loc: string;
  key_points: (TaggedKeyPoint | string)[];
  verbatim_quote: string;
  full_paragraph?: string;
}

export interface ConfusionPair {
  dimension: string;
  left_term: string;
  left_desc: string;
  right_term: string;
  right_desc: string;
}

export interface NodeStudyState {
  node_id: string;
  chapter_id: string;
  cloze_mastered: number; // 0, 1, 2
  user_note: string;
  updated_at: string | null;
}

export interface KnowledgeNode {
  node_id: string;
  section_id: string;
  section_title: string;
  subsection_title: string;
  pages: string;
  logic_role: string;
  sub_mindmap: SubMindmapNode;
  knowledge_points: KnowledgePointItem[];
  confusion_pairs: ConfusionPair[];
  study_state: NodeStudyState;
  stats: {
    total: number;
    single: number;
    indefinite: number;
    tf: number;
    blank: number;
    weak: number;
    learning: number;
    mastered: number;
  };
}

export interface QuestionProgress {
  question_id: string;
  chapter_id: string;
  node_id: string;
  q_type: QuestionType;
  attempts: number;
  wrong_count: number;
  streak: number;
  status: ProgressStatus;
  starred: number;
  last_user_answer: string;
  last_is_correct: number | null;
  last_attempted_at: string | null;
  next_review_at: string | null;
}

export interface StudyQuestion {
  id: string;
  chapter_id: string;
  type: QuestionType;
  source: QuestionSource;
  source_label: string; // e.g. '去年期末真题 #3' | '雨课堂·专题三 #59' | '教材原文精编'
  node_id: string;
  kp_id: string;
  stem: string;
  options: Record<string, string>; // {} for tf / blank; A-D for single; A-E for indefinite
  answer: string; // 'A', 'ACD', 'ABCDE', 'T'/'F', or blank answer joined by ' | '
  blanks?: string[]; // Standard answers per blank slot for type === 'blank'
  accepted_answers?: string[][]; // Optional synonym/variant whitelist per blank slot
  trap_type?: string; // e.g. '考研级概念边界' | '五选排比防漏' | '跨时代嫁接' | '孪生对比' | '冷门史实'
  verbatim_status?: string; // '教材原话直出' | '五选排比原话' | '考研概念辨析' | '史实关联拓展'
  page_ref?: string;
  verbatim_ref: string;
  explanation: string;
  exam_focus?: string;
  progress: QuestionProgress;
}

export interface ChapterDetail {
  chapter_id: string;
  title: string;
  pages: string;
  overview: {
    chapter_thesis_lines: string[];
    mindmap_tree: MindmapSection[];
    directory_judgments: DirectoryJudgment[];
  };
  knowledge_nodes: KnowledgeNode[];
  questions: StudyQuestion[];
  stats: {
    total: number;
    single: number;
    indefinite: number;
    tf: number;
    blank: number;
    nodes: number;
    directory_judgments: number;
  };
}

export interface CrossTopicRow {
  cells: string[];
  chapter_id?: string;
  note?: string;
}

export interface CrossTopicItem {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  columns: string[];
  rows: CrossTopicRow[];
}

export interface CrossTopicsResponse {
  updated_stage: string;
  topics: CrossTopicItem[];
}
