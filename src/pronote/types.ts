/** Plain, JSON-serialisable shapes cached offline. Dates are epoch milliseconds. */

export type FileRef = { id: string; name: string; url: string; isLink: boolean };
export type SubjectRef = { id: string; name: string };

export type LessonItem = {
  id: string;
  kind: 'lesson' | 'activity' | 'detention';
  start: number;
  end: number;
  title: string;
  subject?: SubjectRef;
  color?: string;
  teachers: string[];
  rooms: string[];
  groups: string[];
  canceled: boolean;
  exempted: boolean;
  test: boolean;
  status?: string;
  notes?: string;
  resourceId?: string;
  virtual: string[];
};

export type HomeworkItem = {
  id: string;
  subject: SubjectRef;
  description: string;
  color: string;
  done: boolean;
  deadline: number;
  attachments: FileRef[];
  difficulty: number;
  length?: number;
  returnKind: number;
  uploaded?: FileRef;
  canUpload: boolean;
  resourceId?: string;
  themes: string[];
};

export type GradeVal = { kind: number; points: number };

export type GradeItem = {
  id: string;
  subject: SubjectRef;
  value: GradeVal;
  outOf: GradeVal;
  average?: GradeVal;
  max?: GradeVal;
  min?: GradeVal;
  coefficient: number;
  comment: string;
  date: number;
  isBonus: boolean;
  isOptional: boolean;
  isOutOf20: boolean;
  subjectFile?: FileRef;
  correctionFile?: FileRef;
};

export type SubjectAverage = {
  subject: SubjectRef;
  color: string;
  student?: GradeVal;
  classAverage?: GradeVal;
  max?: GradeVal;
  min?: GradeVal;
  outOf?: GradeVal;
};

export type GradesData = {
  subjects: SubjectAverage[];
  overall?: GradeVal;
  classOverall?: GradeVal;
  grades: GradeItem[];
};

export type PeriodItem = { id: string; name: string; start: number; end: number };
export type PeriodsData = { periods: PeriodItem[]; defaultId?: string };

export type NotebookData = {
  absences: {
    id: string; start: number; end: number; justified: boolean; hoursMissed: number;
    minutesMissed: number; daysMissed: number; reason?: string; shouldParentsJustify: boolean;
  }[];
  delays: { id: string; date: number; minutes: number; justified: boolean; reason?: string; justification?: string }[];
  punishments: {
    id: string; title: string; reasons: string[]; giver: string; date: number; durationMinutes: number;
    workToDo: string; circumstances: string; exclusion: boolean; files: FileRef[];
  }[];
  observations: { id: string; date: number; name: string; kind: number; subject?: string; reason?: string }[];
  measures: { id: string; title: string; start: number; end: number; comments: string; reasons: string[] }[];
};

export type NewsQuestionItem = {
  id: string;
  kind: number;
  title: string;
  content: string;
  choices: { value: string; position: number; isTextInput: boolean }[];
  maximumChoices: number;
  shouldRespectMaximumChoices: boolean;
  answered: boolean;
  selectedAnswers?: number[];
  textInputAnswer?: string;
  attachments: FileRef[];
};

export type NewsEntry = {
  id: string;
  is: 'information' | 'survey';
  title?: string;
  category: string;
  author: string;
  date: number;
  read: boolean;
  content: string;
  attachments: FileRef[];
  needToAcknowledge: boolean;
  acknowledged: boolean;
  acknowledgedDate?: number;
  questions: NewsQuestionItem[];
  isAnonymous: boolean;
};

export type DiscussionItem = {
  id: string;
  subject: string;
  creator?: string;
  recipientName?: string;
  date: number;
  unread: number;
  total: number;
  drafts: number;
  closed: boolean;
  folders: number[];
};

export type MessageItem = {
  id: string;
  content: string;
  date: number;
  author?: string;
  receiver?: string;
  recipients: number;
  files: FileRef[];
  replyingTo?: string;
};

export type FoodItem = { name: string; allergens: { name: string; color: string }[]; labels: { name: string; color: string }[] };
export type MealItem = Partial<Record<'entry' | 'main' | 'side' | 'fromage' | 'dessert' | 'drink', FoodItem[]>> & { name?: string };
export type MenuDay = { date: number; lunch?: MealItem; dinner?: MealItem };

export type EvaluationItem = {
  id: string;
  name: string;
  teacher: string;
  date: number;
  subject: SubjectRef;
  description: string;
  coefficient: number;
  skills: { id: string; level: string; abbreviation: string; name: string; domain: string; pillar: string }[];
};

export type GradebookData = {
  message?: string;
  overall: { name: string; value: string }[];
  subjects: {
    subject: SubjectRef; group: string; coef: number; teachers: string[]; assessments: string[];
    student: number; classAvg: number; max: number; min: number;
  }[];
  url: string;
};

export type ResourceItem = {
  id: string;
  start: number;
  end: number;
  subject: SubjectRef;
  color: string;
  teachers: string[];
  groups: string[];
  hasAssignment: boolean;
  contents: { id: string; title?: string; description?: string; category: string; files: FileRef[] }[];
};

export type AccountInfo = {
  email: string; phone: string; INE: string; address: string[]; postalCode: string; city: string;
  country: string; iCalToken?: string;
};

export type InstanceInfo = {
  holidays: { id: string; name: string; start: number; end: number }[];
  firstDate: number;
  lastDate: number;
  canReadDiscussions: boolean;
  canDiscuss: boolean;
  canDiscussWithTeachers: boolean;
  canDiscussWithStaff: boolean;
  canDiscussWithStudents: boolean;
  tabs: number[];
};

export type HomeLinks = {
  links: { url: string; name: string; description: string }[];
  wallets: { name: string; balance: number; description: string; warning: boolean }[];
};
