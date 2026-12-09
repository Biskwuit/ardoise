import * as P from 'pawnote';
import type { SessionHandle } from 'pawnote';

import type * as T from './types';

/** Live pawnote objects needed for write actions (not serialisable). */
export const live = {
  discussions: new Map<string, P.Discussion>(),
  news: new Map<string, P.NewsInformation | P.NewsSurvey>(),
};

const ms = (d?: Date) => (d ? d.getTime() : 0);
const file = (a: P.Attachment): T.FileRef => ({ id: a.id, name: a.name, url: a.url, isLink: a.kind === P.AttachmentKind.Link });
const subj = (s: P.Subject): T.SubjectRef => ({ id: s.id, name: s.name });
const gv = (v?: P.GradeValue): T.GradeVal | undefined => (v ? { kind: v.kind, points: v.points } : undefined);

const tab = (s: SessionHandle, loc: P.TabLocation) => s.userResource.tabs.get(loc);

export function periodsFor(s: SessionHandle, loc: P.TabLocation): T.PeriodsData {
  const t = tab(s, loc);
  return {
    periods: (t?.periods ?? []).map((p) => ({ id: p.id, name: p.name, start: ms(p.startDate), end: ms(p.endDate) })),
    defaultId: t?.defaultPeriod?.id,
  };
}

function findPeriod(s: SessionHandle, loc: P.TabLocation, id?: string): P.Period | undefined {
  const t = tab(s, loc);
  if (!t) return undefined;
  return t.periods.find((p) => p.id === id) ?? t.defaultPeriod ?? t.periods[0];
}

export const TabLocation = P.TabLocation;

export function instanceInfo(s: SessionHandle): T.InstanceInfo {
  const a = s.user.authorizations;
  return {
    holidays: s.instance.holidays.map((h) => ({ id: h.id, name: h.name, start: ms(h.startDate), end: ms(h.endDate) })),
    firstDate: ms(s.instance.firstDate),
    lastDate: ms(s.instance.lastDate),
    canReadDiscussions: a.canReadDiscussions,
    canDiscuss: a.canDiscuss,
    canDiscussWithTeachers: a.canDiscussWithTeachers,
    canDiscussWithStaff: a.canDiscussWithStaff,
    canDiscussWithStudents: a.canDiscussWithStudents,
    tabs: [...s.userResource.tabs.keys()],
  };
}

export async function timetable(s: SessionHandle, start: Date, end: Date): Promise<T.LessonItem[]> {
  const tt = await P.timetableFromIntervals(s, start, end);
  P.parseTimetable(s, tt, { withSuperposedCanceledClasses: false, withCanceledClasses: true, withPlannedClasses: true });
  return tt.classes
    .map((c): T.LessonItem => {
      const base = {
        id: c.id,
        start: ms(c.startDate),
        end: ms(c.endDate),
        color: c.backgroundColor,
        notes: c.notes,
        canceled: false,
        exempted: false,
        test: false,
        virtual: [] as string[],
        groups: [] as string[],
      };
      if (c.is === 'lesson') {
        return {
          ...base,
          kind: 'lesson',
          title: c.subject?.name ?? c.status ?? '—',
          subject: c.subject ? subj(c.subject) : undefined,
          teachers: [...c.teacherNames, ...c.personalNames],
          rooms: c.classrooms,
          groups: c.groupNames,
          canceled: c.canceled,
          exempted: c.exempted,
          test: c.test,
          status: c.status,
          resourceId: c.lessonResourceID,
          virtual: c.virtualClassrooms,
        };
      }
      if (c.is === 'detention') {
        return {
          ...base,
          kind: 'detention',
          title: c.title ?? 'Retenue',
          teachers: [...c.teacherNames, ...c.personalNames],
          rooms: c.classrooms,
        };
      }
      return { ...base, kind: 'activity', title: c.title, teachers: c.attendants, rooms: [c.resourceValue].filter(Boolean) };
    })
    .sort((a, b) => a.start - b.start);
}

export async function homework(s: SessionHandle, start: Date, end: Date): Promise<T.HomeworkItem[]> {
  const list = await P.assignmentsFromIntervals(s, start, end);
  return list
    .map((a) => ({
      id: a.id,
      subject: subj(a.subject),
      description: a.description,
      color: a.backgroundColor,
      done: a.done,
      deadline: ms(a.deadline),
      attachments: a.attachments.map(file),
      difficulty: a.difficulty,
      length: a.length,
      returnKind: a.return.kind,
      uploaded: a.return.uploaded ? file(a.return.uploaded) : undefined,
      canUpload: a.return.canUpload,
      resourceId: a.resourceID,
      themes: a.themes.map((t) => t.name),
    }))
    .sort((a, b) => a.deadline - b.deadline);
}

export const setHomeworkDone = (s: SessionHandle, id: string, done: boolean) => P.assignmentStatus(s, id, done);

export async function grades(s: SessionHandle, periodId?: string): Promise<T.GradesData> {
  const period = findPeriod(s, P.TabLocation.Grades, periodId);
  if (!period) return { subjects: [], grades: [] };
  const o = await P.gradesOverview(s, period);
  return {
    overall: gv(o.overallAverage),
    classOverall: gv(o.classAverage),
    subjects: o.subjectsAverages.map((a) => ({
      subject: subj(a.subject),
      color: a.backgroundColor,
      student: gv(a.student),
      classAverage: gv(a.class_average),
      max: gv(a.max),
      min: gv(a.min),
      outOf: gv(a.outOf),
    })),
    grades: o.grades
      .map((g) => ({
        id: g.id,
        subject: subj(g.subject),
        value: gv(g.value)!,
        outOf: gv(g.outOf)!,
        average: gv(g.average),
        max: gv(g.max),
        min: gv(g.min),
        coefficient: g.coefficient,
        comment: g.comment,
        date: ms(g.date),
        isBonus: g.isBonus,
        isOptional: g.isOptional,
        isOutOf20: g.isOutOf20,
        subjectFile: g.subjectFile ? file(g.subjectFile) : undefined,
        correctionFile: g.correctionFile ? file(g.correctionFile) : undefined,
      }))
      .sort((a, b) => b.date - a.date),
  };
}

export async function notebook(s: SessionHandle, periodId?: string): Promise<T.NotebookData> {
  const period = findPeriod(s, P.TabLocation.Notebook, periodId);
  const empty: T.NotebookData = { absences: [], delays: [], punishments: [], observations: [], measures: [] };
  if (!period) return empty;
  const n = await P.notebook(s, period);
  return {
    absences: n.absences.map((a) => ({
      id: a.id, start: ms(a.startDate), end: ms(a.endDate), justified: a.justified, hoursMissed: a.hoursMissed,
      minutesMissed: a.minutesMissed, daysMissed: a.daysMissed, reason: a.reason, shouldParentsJustify: a.shouldParentsJustify,
    })),
    delays: n.delays.map((d) => ({
      id: d.id, date: ms(d.date), minutes: d.minutes, justified: d.justified, reason: d.reason, justification: d.justification,
    })),
    punishments: n.punishments.map((p) => ({
      id: p.id, title: p.title, reasons: p.reasons, giver: p.giver, date: ms(p.dateGiven), durationMinutes: p.durationMinutes,
      workToDo: p.workToDo, circumstances: p.circumstances, exclusion: p.exclusion,
      files: [...p.workToDoDocuments, ...p.circumstancesDocuments].map(file),
    })),
    observations: n.observations.map((o) => ({
      id: o.id, date: ms(o.date), name: o.name, kind: o.kind, subject: o.subject?.name, reason: o.reason,
    })),
    measures: n.precautionaryMeasures.map((m) => ({
      id: m.id, title: m.title, start: ms(m.startDate), end: ms(m.endDate), comments: m.comments, reasons: m.reasons,
    })),
  };
}

function mapQuestion(q: P.NewsQuestion): T.NewsQuestionItem {
  return {
    id: q.id,
    kind: q.kind,
    title: q.title || q.fullTitle,
    content: q.content,
    choices: q.choices.map((c) => ({ value: c.value, position: c.position, isTextInput: c.isTextInput })),
    maximumChoices: q.maximumChoices,
    shouldRespectMaximumChoices: q.shouldRespectMaximumChoices,
    answered: q.answered,
    selectedAnswers: q.selectedAnswers,
    textInputAnswer: q.textInputAnswer,
    attachments: q.attachments.map(file),
  };
}

export async function news(s: SessionHandle): Promise<T.NewsEntry[]> {
  const n = await P.news(s);
  live.news.clear();
  return n.items
    .map((it): T.NewsEntry => {
      live.news.set(it.id, it);
      const common = {
        id: it.id,
        title: it.title,
        category: it.category.name,
        author: it.author,
        date: ms(it.startDate ?? it.creationDate),
        read: it.read,
      };
      if (it.is === 'information') {
        return {
          ...common,
          is: 'information',
          content: it.content,
          attachments: it.attachments.map(file),
          needToAcknowledge: it.needToAcknowledge,
          acknowledged: it.acknowledged,
          acknowledgedDate: it.acknowledgedDate ? ms(it.acknowledgedDate) : undefined,
          questions: [],
          isAnonymous: false,
        };
      }
      return {
        ...common,
        is: 'survey',
        content: '',
        attachments: [],
        needToAcknowledge: false,
        acknowledged: false,
        questions: it.questions.map(mapQuestion),
        isAnonymous: it.isAnonymous,
      };
    })
    .sort((a, b) => b.date - a.date);
}

async function liveNews(s: SessionHandle, id: string) {
  if (!live.news.has(id)) await news(s);
  const item = live.news.get(id);
  if (!item) throw new Error('News item not found');
  return item;
}

export async function newsAcknowledge(s: SessionHandle, id: string) {
  const it = await liveNews(s, id);
  if (it.is === 'information') await P.newsInformationAcknowledge(s, it, true);
}

export async function newsMarkRead(s: SessionHandle, id: string) {
  const it = await liveNews(s, id);
  await P.newsRead(s, it, true);
}

export async function newsSubmitSurvey(
  s: SessionHandle,
  id: string,
  answers: Record<string, { selected?: number[]; text?: string }>,
) {
  const it = await liveNews(s, id);
  if (it.is !== 'survey') return;
  for (const q of it.questions) {
    const a = answers[q.id];
    if (!a) continue;
    if (q.kind === P.NewsQuestionKind.TextInput) P.newsQuestionLocalMutate(q, a.text ?? '');
    else P.newsQuestionLocalMutate(q, a.selected ?? [], a.text);
  }
  await P.newsSurveySend(s, it, true);
}

export async function discussions(s: SessionHandle): Promise<T.DiscussionItem[]> {
  const d = await P.discussions(s);
  live.discussions.clear();
  return d.items
    .map((x) => {
      live.discussions.set(x.participantsMessageID, x);
      return {
        id: x.participantsMessageID,
        subject: x.subject,
        creator: x.creator,
        recipientName: x.recipientName,
        date: ms(x.date),
        unread: x.numberOfMessagesUnread,
        total: x.numberOfMessages,
        drafts: x.numberOfDrafts,
        closed: x.closed,
        folders: x.folders.map((f) => f.kind),
      };
    })
    .sort((a, b) => b.date - a.date);
}

async function liveDiscussion(s: SessionHandle, id: string) {
  if (!live.discussions.has(id)) await discussions(s);
  const d = live.discussions.get(id);
  if (!d) throw new Error('Discussion not found');
  return d;
}

export async function messages(s: SessionHandle, id: string) {
  const d = await liveDiscussion(s, id);
  const m = await P.discussionMessages(s, d, true);
  const list: T.MessageItem[] = m.sents
    .map((x) => ({
      id: x.id,
      content: x.content,
      date: ms(x.creationDate),
      author: x.author?.name,
      receiver: x.receiver?.name,
      recipients: x.amountOfRecipients,
      files: x.files.map(file),
      replyingTo: x.replyingTo?.author?.name,
    }))
    .sort((a, b) => a.date - b.date);
  return { messages: list, canReply: m.sendAction !== undefined && !d.closed, canIncludeAll: m.canIncludeStudentsAndParents };
}

export async function sendMessage(s: SessionHandle, id: string, content: string) {
  const d = await liveDiscussion(s, id);
  await P.discussionSendMessage(s, d, content);
}

export async function trashDiscussion(s: SessionHandle, id: string) {
  const d = await liveDiscussion(s, id);
  await P.discussionTrash(s, d);
}

export async function recipients(s: SessionHandle, kind: 'teacher' | 'staff' | 'student') {
  const k = kind === 'teacher' ? P.EntityKind.Teacher : kind === 'staff' ? P.EntityKind.Personal : P.EntityKind.Student;
  const list = await P.newDiscussionRecipients(s, k);
  return list;
}

export const createDiscussion = (s: SessionHandle, subject: string, content: string, to: P.NewDiscussionRecipient[]) =>
  P.newDiscussion(s, subject, content, to);

const foods = (f?: readonly P.Food[]): T.FoodItem[] | undefined =>
  f?.map((x) => ({ name: x.name, allergens: [...x.allergens], labels: [...x.labels] }));

const meal = (m?: P.Meal): T.MealItem | undefined =>
  m
    ? {
        name: m.name,
        entry: foods(m.entry),
        main: foods(m.main),
        side: foods(m.side),
        fromage: foods(m.fromage),
        dessert: foods(m.dessert),
        drink: foods(m.drink),
      }
    : undefined;

export async function menus(s: SessionHandle, date: Date): Promise<T.MenuDay[]> {
  const w = await P.menus(s, date);
  return w.days.map((d) => ({ date: ms(d.date), lunch: meal(d.lunch), dinner: meal(d.dinner) }));
}

export async function evaluations(s: SessionHandle, periodId?: string): Promise<T.EvaluationItem[]> {
  const period = findPeriod(s, P.TabLocation.Evaluations, periodId);
  if (!period) return [];
  const list = await P.evaluations(s, period);
  return list
    .map((e) => ({
      id: e.id,
      name: e.name,
      teacher: e.teacher,
      date: ms(e.date),
      subject: subj(e.subject),
      description: e.description,
      coefficient: e.coefficient,
      skills: e.skills.map((k) => ({
        id: k.id,
        level: k.level,
        abbreviation: k.abbreviation,
        name: k.itemName ?? k.domainName,
        domain: k.domainName,
        pillar: k.pillarName,
      })),
    }))
    .sort((a, b) => b.date - a.date);
}

export async function gradebook(s: SessionHandle, periodId?: string): Promise<T.GradebookData | null> {
  const period = findPeriod(s, P.TabLocation.Gradebook, periodId);
  if (!period) return null;
  const g = await P.gradebook(s, period);
  return {
    message: g.message,
    overall: g.overallAssessments,
    url: g.url,
    subjects: g.subjects.map((x) => ({
      subject: subj(x.subject),
      group: x.subjectGroup,
      coef: x.coef,
      teachers: x.teachers,
      assessments: x.assessments,
      student: x.averages.student,
      classAvg: x.averages.classOverall,
      max: x.averages.max,
      min: x.averages.min,
    })),
  };
}

export async function gradebookPDF(s: SessionHandle, periodId?: string) {
  const period = findPeriod(s, P.TabLocation.Gradebook, periodId);
  if (!period) throw new Error('No period');
  return P.gradebookPDF(s, period);
}

const mapResource = (r: P.Resource): T.ResourceItem => ({
  id: r.id,
  start: ms(r.startDate),
  end: ms(r.endDate),
  subject: subj(r.subject),
  color: r.backgroundColor,
  teachers: r.teachers,
  groups: r.groups,
  hasAssignment: r.haveAssignment,
  contents: r.contents.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.categoryText ?? '',
    files: c.files.map(file),
  })),
});

export async function resources(s: SessionHandle, start: Date, end: Date): Promise<T.ResourceItem[]> {
  const list = await P.resourcesFromIntervals(s, start, end);
  return list.map(mapResource).sort((a, b) => b.start - a.start);
}

export async function resource(s: SessionHandle, id: string) {
  return mapResource(await P.resource(s, id));
}

export async function account(s: SessionHandle): Promise<T.AccountInfo> {
  const a = await P.account(s);
  return {
    email: a.email, phone: a.phone, INE: a.INE, address: a.address, postalCode: a.postalCode,
    city: a.city, country: a.country, iCalToken: a.iCalToken,
  };
}

export const icalURL = (s: SessionHandle, token: string) => P.timetableICalURL(s, token);

export async function homeLinks(s: SessionHandle): Promise<T.HomeLinks> {
  const h = await P.homepage(s);
  return {
    links: h.links.map((l) => ({ ...l })),
    wallets: (h.partnerARD?.wallets ?? []).map((w) => ({
      name: w.name, balance: w.balance, description: w.balanceDescription, warning: w.warning,
    })),
  };
}
