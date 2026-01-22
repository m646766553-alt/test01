
export type ChildId = 'child1' | 'child2';
export type TransactionType = 'expense' | 'income';

export interface Child {
  id: ChildId;
  name: string;
  color: string;
  secondaryColor: string;
}

export interface PauseRange {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
}

export interface Course {
  id: string;
  name: string;
  totalPrice: number;
  totalSessions: number;
  unitPrice: number;
  childId: ChildId;
  startDate: string; // YYYY-MM-DD
  daysOfWeek: number[]; // 0-6 (Sunday-Saturday)
  pauseRanges: PauseRange[]; // Scheduled periods where classes are suspended
  extraSessions: string[]; // Specific dates for manual interventions (extra classes)
  leaveDates: string[]; // Specific dates where the child took a leave (session skipped and pushed back)
  notes?: string;
  isActive: boolean;
}

export interface Transaction {
  id: string;
  courseId?: string; // If present, it's a course session
  date: string; // YYYY-MM-DD
  amount: number;
  description: string;
  childId?: ChildId;
  notes?: string;
  type: TransactionType;
}

export type DailyExpense = Transaction;

export interface Holiday {
  date: string; // MM-DD
  name: string;
}

export interface CalendarDay {
  date: Date;
  isCurrentMonth: boolean;
  holiday?: string;
  transactions: Transaction[];
  totalExpense: number;
  totalIncome: number;
}
