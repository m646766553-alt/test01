
import { format, addDays, isSameDay, parseISO, getDay, isWithinInterval } from 'date-fns';
import { Course, Transaction } from './types';

/**
 * Calculates all scheduled sessions for a course based on its rules, pauses, extra sessions, and leaves.
 */
export const getCourseSessions = (course: Course): Transaction[] => {
  if (!course.isActive) return [];
  
  const sessions: Transaction[] = [];
  let currentDate = parseISO(course.startDate);
  let sessionsFound = 0;

  // Search up to 2 years in future to avoid infinite loops
  const maxDate = addDays(currentDate, 730);

  while (sessionsFound < course.totalSessions && currentDate <= maxDate) {
    const dateStr = format(currentDate, 'yyyy-MM-dd');
    const dayOfWeek = getDay(currentDate);

    // 1. Check if this is an extra manual session
    const isExtra = course.extraSessions?.includes(dateStr);
    
    // 2. Check if it's a regular scheduled day
    const isScheduledDay = course.daysOfWeek.includes(dayOfWeek);
    
    // 3. Check if date is within any pause range
    const isPaused = course.pauseRanges?.some(range => 
      isWithinInterval(currentDate, { 
        start: parseISO(range.start), 
        end: parseISO(range.end) 
      })
    );

    // 4. Check if child took a leave on this day
    const isLeave = course.leaveDates?.includes(dateStr);

    // Logic: Session is added if (it's an extra session OR (it's a scheduled day AND not paused)) AND it's NOT a leave
    if ((isExtra || (isScheduledDay && !isPaused)) && !isLeave) {
      sessions.push({
        id: `${course.id}-session-${sessionsFound}`,
        courseId: course.id,
        date: dateStr,
        amount: course.unitPrice,
        description: course.name,
        childId: course.childId,
        notes: isExtra ? `第 ${sessionsFound + 1} 课 (额外加课)` : `第 ${sessionsFound + 1} 课`,
        type: 'expense'
      });
      sessionsFound++;
    }
    
    currentDate = addDays(currentDate, 1);
  }
  
  return sessions;
};

export const formatCurrency = (amount: number) => {
  const formatted = new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(Math.abs(amount));
  
  return amount < 0 ? `-${formatted}` : formatted;
};
