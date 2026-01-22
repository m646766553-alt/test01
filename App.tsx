
import React, { useState, useMemo, useEffect } from 'react';
import { 
  format, addMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, 
  eachDayOfInterval, isSameMonth, isSameDay, parseISO, getDay, isWithinInterval
} from 'date-fns';
import { Course, Transaction, TransactionType, ChildId, PauseRange } from './types';
import { CHILDREN, HOLIDAYS, DAYS_OF_WEEK } from './constants';
import { getCourseSessions, formatCurrency } from './utils';
import Modal from './components/Modal';

const App: React.FC = () => {
  // State with LocalStorage Persistence
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const [monthCount, setMonthCount] = useState(() => {
    try {
      const saved = localStorage.getItem('sffm_month_count');
      return saved ? Number(saved) : 3;
    } catch { return 3; }
  });

  const [courses, setCourses] = useState<Course[]>(() => {
    try {
      const saved = localStorage.getItem('sffm_courses');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem('sffm_transactions');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  
  // Persistence Effects
  useEffect(() => {
    localStorage.setItem('sffm_month_count', String(monthCount));
  }, [monthCount]);

  useEffect(() => {
    localStorage.setItem('sffm_courses', JSON.stringify(courses));
  }, [courses]);

  useEffect(() => {
    localStorage.setItem('sffm_transactions', JSON.stringify(transactions));
  }, [transactions]);

  // Modals
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [isDayDetailOpen, setIsDayDetailOpen] = useState(false);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  // Editing state
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);

  // Quick entry state
  const [entryType, setEntryType] = useState<TransactionType>('expense');
  const [entryDesc, setEntryDesc] = useState('');
  const [entryAmt, setEntryAmt] = useState('');
  const [entryChild, setEntryChild] = useState<ChildId | undefined>('child1');

  // Form State for new/editing Course
  const defaultCourse: Partial<Course> = {
    name: '',
    totalPrice: 0,
    totalSessions: 10,
    childId: 'child1',
    startDate: format(new Date(), 'yyyy-MM-dd'),
    daysOfWeek: [],
    pauseRanges: [],
    extraSessions: [],
    leaveDates: [],
    isActive: true
  };
  const [newCourse, setNewCourse] = useState<Partial<Course>>(defaultCourse);

  const allTransactions = useMemo(() => {
    const courseSessions = courses.flatMap(getCourseSessions);
    return [...courseSessions, ...transactions];
  }, [courses, transactions]);

  const months = useMemo(() => {
    return Array.from({ length: monthCount }).map((_, i) => addMonths(currentDate, i));
  }, [currentDate, monthCount]);

  const getTransactionsForDay = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return allTransactions.filter(e => e.date === dateStr);
  };

  const getTransactionsForMonth = (monthDate: Date) => {
    return allTransactions.filter(e => isSameMonth(parseISO(e.date), monthDate));
  };

  const getHoliday = (date: Date) => {
    const dateStr = format(date, 'MM-dd');
    return HOLIDAYS.find(h => h.date === dateStr);
  };

  const handleOpenCourseModal = (course?: Course) => {
    if (course) {
      setNewCourse({ ...course });
      setEditingCourseId(course.id);
      setIsProjectManagerOpen(false); 
    } else {
      setNewCourse(defaultCourse);
      setEditingCourseId(null);
    }
    setIsCourseModalOpen(true);
  };

  const handleSaveCourse = () => {
    if (!newCourse.name || !newCourse.totalPrice || !newCourse.totalSessions || !newCourse.daysOfWeek?.length || !newCourse.startDate) {
      alert("请填写完整课程信息（包括名称、金额、课次、日期及上课周期）");
      return;
    }
    const unitPrice = (newCourse.totalPrice || 0) / (newCourse.totalSessions || 1);
    
    if (editingCourseId) {
      setCourses(courses.map(c => c.id === editingCourseId ? { ...newCourse as Course, unitPrice } : c));
    } else {
      const course: Course = {
        ...newCourse as Course,
        id: `course-${Date.now()}`,
        unitPrice,
        leaveDates: newCourse.leaveDates || []
      };
      setCourses([...courses, course]);
    }
    
    setIsCourseModalOpen(false);
    setNewCourse(defaultCourse);
    setEditingCourseId(null);
  };

  const toggleExtraSession = (courseId: string, date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    setCourses(courses.map(c => {
      if (c.id === courseId) {
        const extra = c.extraSessions || [];
        const isPresent = extra.includes(dateStr);
        return {
          ...c,
          extraSessions: isPresent ? extra.filter(d => d !== dateStr) : [...extra, dateStr]
        };
      }
      return c;
    }));
  };

  const toggleLeaveDate = (courseId: string, date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    setCourses(courses.map(c => {
      if (c.id === courseId) {
        const leaves = c.leaveDates || [];
        const isPresent = leaves.includes(dateStr);
        return {
          ...c,
          leaveDates: isPresent ? leaves.filter(d => d !== dateStr) : [...leaves, dateStr]
        };
      }
      return c;
    }));
  };

  const addPauseRange = (start: string, end: string) => {
    if (!start || !end) return;
    setNewCourse(prev => ({
      ...prev,
      pauseRanges: [...(prev.pauseRanges || []), { start, end }]
    }));
  };

  const handleAddQuickTransaction = () => {
    if (entryDesc && entryAmt && selectedDay) {
      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        date: format(selectedDay, 'yyyy-MM-dd'),
        amount: Number(entryAmt),
        description: entryDesc,
        childId: entryType === 'expense' ? entryChild : undefined,
        type: entryType,
        notes: entryType === 'income' ? '收入记录' : '手动支出'
      };
      setTransactions([...transactions, newTx]);
      setEntryDesc('');
      setEntryAmt('');
    }
  };

  const deleteTransaction = (id: string) => {
    setTransactions(transactions.filter(t => t.id !== id));
  };

  return (
    <div className="min-h-screen pb-32">
      {/* Header */}
      <header className="sticky top-0 z-50 px-6 py-4">
        <div className="max-w-7xl mx-auto glass-card rounded-3xl px-8 h-20 flex items-center justify-between border-white/40 shadow-xl shadow-indigo-500/5">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-300/30 draggable-region">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-gray-950">
                智汇 <span className="text-indigo-700">家庭管家</span>
              </h1>
              <p className="text-[10px] font-extrabold text-gray-900 uppercase tracking-[0.2em]">Family Finance Master Pro</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-6">
            <div className="hidden md:flex bg-white/40 ring-1 ring-white/60 rounded-2xl p-1.5 backdrop-blur-sm">
              {[3, 6, 12].map(num => (
                <button
                  key={num}
                  onClick={() => setMonthCount(num)}
                  className={`px-5 py-2 text-xs font-black rounded-xl transition-all ${
                    monthCount === num ? 'bg-white shadow-md text-indigo-800' : 'text-gray-900 hover:text-indigo-700'
                  }`}
                >
                  {num}月
                </button>
              ))}
            </div>
            
            <button 
              onClick={() => handleOpenCourseModal()}
              className="bg-indigo-700 hover:bg-indigo-600 text-white px-6 py-3 rounded-2xl font-black shadow-xl shadow-indigo-300/40 transition-all active:scale-95 flex items-center"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
              </svg>
              开设课程
            </button>
          </div>
        </div>
      </header>

      {/* Main Grid Section */}
      <main className="max-w-[1600px] mx-auto px-8 mt-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-12">
          {months.map((monthDate, idx) => {
            const monthlyTxs = getTransactionsForMonth(monthDate);
            const monthlyExpense = monthlyTxs.filter(t => t.type === 'expense').reduce((sum, e) => sum + e.amount, 0);
            const monthlyIncome = monthlyTxs.filter(t => t.type === 'income').reduce((sum, e) => sum + e.amount, 0);
            const monthlyBalance = monthlyIncome - monthlyExpense;

            return (
              <div key={idx} className="group calendar-transition hover:translate-y-[-4px]">
                <div className="glass-card rounded-[2.5rem] overflow-hidden border-white/60">
                  <div className="px-8 py-6 bg-gradient-to-r from-white/60 to-transparent">
                    <div className="flex justify-between items-start mb-4">
                      <h2 className="text-3xl font-black text-gray-950 leading-none">{format(monthDate, 'M月')}</h2>
                      <div className="text-right">
                        <p className="text-[10px] text-gray-950 font-black uppercase tracking-widest">月度结余</p>
                        <p className={`text-xl font-black drop-shadow-sm ${monthlyBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {formatCurrency(monthlyBalance)}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-between border-t border-gray-950/20 pt-4">
                      <div>
                        <p className="text-[9px] text-emerald-700 font-black uppercase tracking-wider">收入</p>
                        <p className="text-sm font-black text-gray-950">+{formatCurrency(monthlyIncome)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[9px] text-rose-600 font-black uppercase tracking-wider">支出</p>
                        <p className="text-sm font-black text-gray-950">-{formatCurrency(monthlyExpense)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="px-6 pb-10">
                    <div className="grid grid-cols-7 mb-4">
                      {DAYS_OF_WEEK.map(day => (
                        <div key={day} className="text-center text-[11px] font-black text-indigo-900 uppercase">{day}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-3">
                      {(() => {
                        const start = startOfWeek(startOfMonth(monthDate));
                        const end = endOfWeek(endOfMonth(monthDate));
                        const days = eachDayOfInterval({ start, end });
                        return days.map((day, dIdx) => {
                          const dayTxs = getTransactionsForDay(day);
                          const dayExp = dayTxs.filter(t => t.type === 'expense').reduce((sum, e) => sum + e.amount, 0);
                          const dayInc = dayTxs.filter(t => t.type === 'income').reduce((sum, e) => sum + e.amount, 0);
                          const holiday = getHoliday(day);
                          const isToday = isSameDay(day, new Date());
                          const isCurrentMonth = isSameMonth(day, monthDate);
                          const dateStr = format(day, 'yyyy-MM-dd');

                          // Identify if any course has a leave on this day
                          const hasLeave = courses.some(c => c.leaveDates?.includes(dateStr));

                          return (
                            <div 
                              key={dIdx}
                              onClick={() => { setSelectedDay(day); setIsDayDetailOpen(true); }}
                              className={`aspect-square p-2 cursor-pointer transition-all duration-300 rounded-2xl relative flex flex-col items-center justify-center ${
                                !isCurrentMonth ? 'opacity-15 grayscale' : 'hover:bg-indigo-100/50 hover:shadow-inner bg-white/20'
                              } ${isToday ? 'bg-indigo-700/20 ring-2 ring-indigo-700/40' : ''}`}
                            >
                              <span className={`text-sm font-black mb-1 ${isToday ? 'text-indigo-900' : 'text-gray-950'}`}>
                                {format(day, 'd')}
                              </span>
                              
                              {holiday && (
                                <span className="absolute top-1 right-1 text-[8px] text-rose-700 font-black bg-rose-100/80 px-1 rounded-sm ring-1 ring-rose-200/50">
                                  {holiday.name}
                                </span>
                              )}

                              <div className="flex flex-col space-y-0.5 mt-0.5 items-center">
                                {dayInc > 0 && <div className="w-1.5 h-1.5 rounded-full bg-emerald-600 shadow-sm" />}
                                <div className="flex space-x-0.5">
                                  {Array.from(new Set(dayTxs.filter(t => t.type === 'expense').map(e => e.childId))).map(childId => {
                                    const child = CHILDREN.find(c => c.id === childId);
                                    return <div key={childId} className={`w-1 h-1 rounded-full ${child?.color || 'bg-gray-800'} shadow-sm`} />;
                                  })}
                                  {hasLeave && <div className="w-1 h-1 rounded-full bg-orange-400 shadow-sm" title="有课程请假" />}
                                </div>
                              </div>

                              {(dayExp > 0 || dayInc > 0) && (
                                <div className="mt-1 text-[8px] font-black tracking-tighter">
                                  {dayInc > 0 && <span className="text-emerald-700">+{dayInc.toFixed(0)} </span>}
                                  {dayExp > 0 && <span className="text-rose-700">-{dayExp.toFixed(0)}</span>}
                                </div>
                              )}
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Course Modal */}
      <Modal isOpen={isCourseModalOpen} onClose={() => setIsCourseModalOpen(false)} title={editingCourseId ? "编辑课程项目" : "创建新课程项目"}>
        <div className="space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar pr-2">
          <div className="bg-indigo-100/50 p-4 rounded-3xl border border-indigo-200/50">
            <label className="block text-[11px] font-black text-indigo-900 uppercase tracking-widest mb-2">项目核心信息</label>
            <input 
              type="text" 
              className="w-full bg-white border-0 ring-1 ring-indigo-200/50 rounded-2xl px-5 py-3 font-bold text-gray-950 focus:ring-4 focus:ring-indigo-600/20 outline-none transition-all placeholder:text-gray-600"
              placeholder="课程名称，如：篮球训练"
              value={newCourse.name}
              onChange={e => setNewCourse({...newCourse, name: e.target.value})}
            />
            <div className="grid grid-cols-2 gap-4 mt-4">
              <input 
                type="number" 
                placeholder="总预算 (¥)"
                className="w-full bg-white border-0 ring-1 ring-indigo-200/50 rounded-2xl px-5 py-3 font-bold text-gray-950 focus:ring-4 focus:ring-indigo-600/20 outline-none"
                value={newCourse.totalPrice || ''}
                onChange={e => setNewCourse({...newCourse, totalPrice: Number(e.target.value)})}
              />
              <input 
                type="number" 
                placeholder="总课次"
                className="w-full bg-white border-0 ring-1 ring-indigo-200/50 rounded-2xl px-5 py-3 font-bold text-gray-950 focus:ring-4 focus:ring-indigo-600/20 outline-none"
                value={newCourse.totalSessions || ''}
                onChange={e => setNewCourse({...newCourse, totalSessions: Number(e.target.value)})}
              />
            </div>
            <div className="mt-4">
              <label className="block text-[11px] font-black text-indigo-900 uppercase tracking-widest mb-2">开始日期</label>
              <input 
                type="date" 
                className="w-full bg-white border-0 ring-1 ring-indigo-200/50 rounded-2xl px-5 py-3 font-bold text-gray-950 focus:ring-4 focus:ring-indigo-600/20 outline-none transition-all"
                value={newCourse.startDate}
                onChange={e => setNewCourse({...newCourse, startDate: e.target.value})}
              />
            </div>
          </div>
          
          <div>
            <label className="block text-[11px] font-black text-gray-950 uppercase tracking-widest mb-3">分配成员</label>
            <div className="grid grid-cols-2 gap-4">
              {CHILDREN.map(child => (
                <button
                  key={child.id}
                  onClick={() => setNewCourse({...newCourse, childId: child.id})}
                  className={`relative overflow-hidden py-3 rounded-3xl border-2 transition-all ${
                    newCourse.childId === child.id ? `${child.color.replace('bg-', 'border-')} bg-white shadow-md` : 'border-gray-300 bg-white/40'
                  }`}
                >
                  <span className={`relative font-black ${newCourse.childId === child.id ? 'text-gray-950' : 'text-gray-800'}`}>{child.name}</span>
                </button>
              ))}
            </div>
          </div>
          
          <div>
            <label className="block text-[11px] font-black text-gray-950 uppercase tracking-widest mb-3">周期排班 (多选)</label>
            <div className="flex justify-between bg-white/40 ring-1 ring-gray-950/20 rounded-2xl p-2">
              {[0,1,2,3,4,5,6].map(day => (
                <button
                  key={day}
                  onClick={() => setNewCourse(prev => ({
                    ...prev,
                    daysOfWeek: prev.daysOfWeek?.includes(day) ? prev.daysOfWeek.filter(d => d !== day) : [...(prev.daysOfWeek || []), day]
                  }))}
                  className={`w-10 h-10 flex items-center justify-center rounded-xl font-black transition-all ${
                    newCourse.daysOfWeek?.includes(day) ? 'bg-indigo-700 text-white scale-110 shadow-lg' : 'text-gray-900 hover:bg-white'
                  }`}
                >
                  {DAYS_OF_WEEK[day]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black text-gray-950 uppercase tracking-widest mb-3">暂停周期设置 (寒暑假/节假日)</label>
            <div className="space-y-2">
              {(newCourse.pauseRanges || []).map((range, ridx) => (
                <div key={ridx} className="flex items-center justify-between bg-white p-3 rounded-2xl border border-gray-300 shadow-sm">
                  <span className="text-xs font-bold text-gray-950">{range.start} 至 {range.end}</span>
                  <button 
                    onClick={() => setNewCourse(p => ({...p, pauseRanges: p.pauseRanges?.filter((_, i) => i !== ridx)}))}
                    className="text-rose-600 p-1 hover:bg-rose-50 rounded-lg"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <input type="date" id="p_start" className="text-xs font-bold bg-white/50 border border-gray-400 p-2 rounded-xl text-gray-950" />
                <input type="date" id="p_end" className="text-xs font-bold bg-white/50 border border-gray-400 p-2 rounded-xl text-gray-950" />
              </div>
              <button 
                onClick={() => {
                  const s = (document.getElementById('p_start') as HTMLInputElement).value;
                  const e = (document.getElementById('p_end') as HTMLInputElement).value;
                  if(s && e) {
                    addPauseRange(s, e);
                    (document.getElementById('p_start') as HTMLInputElement).value = '';
                    (document.getElementById('p_end') as HTMLInputElement).value = '';
                  }
                }}
                className="w-full py-2 bg-indigo-50 text-indigo-800 rounded-xl font-black text-xs hover:bg-indigo-100 ring-1 ring-indigo-200/50"
              >
                + 添加暂停周期
              </button>
            </div>
          </div>
          
          <button 
            onClick={handleSaveCourse}
            className="w-full bg-indigo-700 py-4 rounded-[2rem] text-white font-black text-lg shadow-xl shadow-indigo-300/30 hover:bg-indigo-600 transition-all"
          >
            {editingCourseId ? "保存修改" : "确认开设"}
          </button>
        </div>
      </Modal>

      {/* Day Detail Modal */}
      <Modal isOpen={isDayDetailOpen} onClose={() => setIsDayDetailOpen(false)} title="单日详情与干预">
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-4">
             <div className="bg-indigo-100/60 px-4 py-2 rounded-2xl font-black text-indigo-950 border border-indigo-200/50">
               {selectedDay ? format(selectedDay, 'yyyy / MM / dd') : ''}
             </div>
          </div>

          <div className="space-y-3 max-h-[30vh] overflow-y-auto custom-scrollbar pr-1">
            {selectedDay && getTransactionsForDay(selectedDay).map((tx, idx) => (
              <div key={idx} className="bg-white/90 border border-white p-3 rounded-2xl flex justify-between items-center shadow-sm">
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white font-black text-xs ${tx.type === 'income' ? 'bg-emerald-600' : (CHILDREN.find(c=>c.id===tx.childId)?.color || 'bg-gray-800')}`}>
                    {tx.type === 'income' ? '收' : '支'}
                  </div>
                  <div>
                    <h4 className="font-black text-gray-950 text-sm">{tx.description}</h4>
                    <p className="text-[10px] font-extrabold text-gray-800">{tx.notes}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <p className={`font-black ${tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </p>
                  {tx.courseId && (
                    <button 
                      onClick={() => toggleLeaveDate(tx.courseId!, selectedDay!)}
                      className="text-orange-600 p-1.5 hover:bg-orange-50 rounded-lg ring-1 ring-orange-100"
                      title="标记请假 (自动顺延)"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    </button>
                  )}
                  {/* Delete manual transactions only */}
                  {!tx.courseId && (
                    <button onClick={() => deleteTransaction(tx.id)} className="text-gray-400 hover:text-rose-500">
                       <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
            
            {/* Show any course that was supposed to happen but child is on leave */}
            {selectedDay && courses.map(c => {
               const dateStr = format(selectedDay, 'yyyy-MM-dd');
               if (c.leaveDates?.includes(dateStr)) {
                 return (
                  <div key={`leave-${c.id}`} className="bg-orange-50/50 border border-orange-200/50 p-3 rounded-2xl flex justify-between items-center shadow-sm">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-orange-500 text-white font-black text-[10px]">请假</div>
                      <div>
                        <h4 className="font-black text-gray-900 text-sm opacity-60 line-through">{c.name}</h4>
                        <p className="text-[10px] font-extrabold text-orange-800">已请假，课时自动顺延</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => toggleLeaveDate(c.id, selectedDay!)}
                      className="text-gray-950 p-1.5 hover:bg-white rounded-lg ring-1 ring-gray-200 font-black text-[10px]"
                    >
                      取消请假
                    </button>
                  </div>
                 );
               }
               return null;
            })}
          </div>

          {/* Quick Intervene for existing courses */}
          {selectedDay && courses.length > 0 && (
            <div className="bg-gray-100/50 p-4 rounded-3xl space-y-3 border border-gray-200/50">
              <label className="block text-[10px] font-black text-gray-800 uppercase tracking-widest">排期干预 (额外加课/补课)</label>
              <div className="flex flex-wrap gap-2">
                {courses.map(course => {
                  const dateStr = format(selectedDay, 'yyyy-MM-dd');
                  const isExtraOnDay = course.extraSessions?.includes(dateStr);
                  const sessions = getCourseSessions(course);
                  const isScheduledOnDay = sessions.some(s => s.date === dateStr);
                  const isLeaveOnDay = course.leaveDates?.includes(dateStr);
                  
                  if (isLeaveOnDay) return null; // Already handled above

                  return (
                    <button
                      key={course.id}
                      onClick={() => toggleExtraSession(course.id, selectedDay)}
                      className={`px-3 py-2 rounded-xl text-[10px] font-black transition-all border-2 ${
                        isExtraOnDay ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-white text-gray-950 border-gray-300 hover:border-indigo-300'
                      }`}
                    >
                      {isExtraOnDay ? '取消额外: ' : '额外加课: '}{course.name}
                      {isScheduledOnDay && !isExtraOnDay && <span className="ml-1 opacity-60">(已有排期)</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-gray-950/10">
             <div className="flex bg-white/50 ring-1 ring-gray-950/10 p-1 rounded-2xl mb-4">
                <button onClick={() => setEntryType('expense')} className={`flex-1 py-1.5 rounded-xl text-[10px] font-black ${entryType === 'expense' ? 'bg-white text-rose-700 shadow-md' : 'text-gray-800'}`}>支出</button>
                <button onClick={() => setEntryType('income')} className={`flex-1 py-1.5 rounded-xl text-[10px] font-black ${entryType === 'income' ? 'bg-white text-emerald-700 shadow-md' : 'text-gray-800'}`}>收入</button>
             </div>
             <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="描述" className="col-span-2 bg-white ring-1 ring-gray-300 rounded-xl px-3 py-2 font-bold text-xs text-gray-950 placeholder:text-gray-500" value={entryDesc} onChange={e=>setEntryDesc(e.target.value)} />
                <input type="number" placeholder="金额" className="bg-white ring-1 ring-gray-300 rounded-xl px-3 py-2 font-bold text-xs text-gray-950 placeholder:text-gray-500" value={entryAmt} onChange={e=>setEntryAmt(e.target.value)} />
                {entryType === 'expense' && (
                  <select className="bg-white ring-1 ring-gray-300 rounded-xl px-2 py-2 font-bold text-xs text-gray-950" value={entryChild} onChange={e=>setEntryChild(e.target.value as ChildId)}>
                    {CHILDREN.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    <option value="">公共</option>
                  </select>
                )}
             </div>
             <button onClick={handleAddQuickTransaction} className={`w-full mt-3 py-3 rounded-2xl text-white font-black text-sm ${entryType === 'income' ? 'bg-emerald-600 shadow-emerald-200' : 'bg-rose-600 shadow-rose-200'}`}>立即入账</button>
          </div>
        </div>
      </Modal>

      {/* Project Management Modal */}
      <Modal isOpen={isProjectManagerOpen} onClose={() => setIsProjectManagerOpen(false)} title="课程全景管理">
         <div className="space-y-6 max-h-[65vh] overflow-y-auto custom-scrollbar pr-1">
           {courses.length > 0 ? courses.map(course => {
             const sessions = getCourseSessions(course);
             const endDate = sessions.length > 0 ? sessions[sessions.length - 1].date : course.startDate;
             const leaveCount = course.leaveDates?.length || 0;
             
             return (
               <div key={course.id} className="bg-white/95 border border-white p-5 rounded-[2.5rem] shadow-xl relative overflow-hidden group">
                  <div className="flex justify-between items-start relative z-10">
                     <div className="flex items-center space-x-4">
                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-lg ${CHILDREN.find(c => c.id === course.childId)?.color}`}>
                           <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                        </div>
                        <div>
                          <h4 className="font-black text-gray-950 text-lg leading-tight">{course.name}</h4>
                          <p className="text-[10px] font-black text-gray-800 uppercase tracking-widest">{CHILDREN.find(c => c.id === course.childId)?.name}</p>
                        </div>
                     </div>
                     <div className="flex space-x-2">
                        <button onClick={() => handleOpenCourseModal(course)} className="text-indigo-700 p-2 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-all ring-1 ring-indigo-100">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                        </button>
                        <button onClick={() => setCourses(courses.filter(c => c.id !== course.id))} className="text-rose-700 p-2 bg-rose-50 rounded-xl hover:bg-rose-100 transition-all ring-1 ring-rose-100">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                     </div>
                  </div>

                  <div className="mt-4 bg-gray-50/50 ring-1 ring-gray-200 p-4 rounded-3xl">
                    <div className="flex justify-between items-center mb-3">
                       <div className="text-center">
                         <p className="text-[9px] font-black text-gray-800 uppercase mb-1">开始日期</p>
                         <p className="font-black text-xs text-gray-950">{course.startDate}</p>
                       </div>
                       <div className="flex-1 mx-4 h-[1px] bg-indigo-200 border-dashed" />
                       <div className="text-center">
                         <p className="text-[9px] font-black text-gray-800 uppercase mb-1">预计结束</p>
                         <p className="font-black text-xs text-gray-950">{endDate}</p>
                       </div>
                    </div>
                    
                    <div className="grid grid-cols-4 gap-2 pt-3 border-t border-gray-200">
                       <div className="text-center">
                         <p className="text-[9px] font-black text-gray-800 mb-1">总价</p>
                         <p className="font-black text-sm text-gray-950">¥{course.totalPrice.toFixed(0)}</p>
                       </div>
                       <div className="text-center">
                         <p className="text-[9px] font-black text-gray-800 mb-1">课次</p>
                         <p className="font-black text-sm text-gray-950">{course.totalSessions}</p>
                       </div>
                       <div className="text-center">
                         <p className="text-[9px] font-black text-gray-800 mb-1">请假</p>
                         <p className="font-black text-sm text-orange-600">{leaveCount}</p>
                       </div>
                       <div className="text-center">
                         <p className="text-[9px] font-black text-gray-800 mb-1">单价</p>
                         <p className="font-black text-sm text-indigo-800 font-bold">¥{course.unitPrice.toFixed(1)}</p>
                       </div>
                    </div>
                  </div>
               </div>
             );
           }) : <p className="text-center py-12 text-gray-950 font-black uppercase border-2 border-dashed border-gray-300 rounded-3xl">暂无活跃课程</p>}
         </div>
      </Modal>

      {/* Summary Island */}
      <footer className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 w-full max-w-4xl px-6">
        <div className="glass-card rounded-[2.5rem] px-8 py-5 flex items-center justify-between border-white/50 shadow-2xl ring-1 ring-indigo-500/10">
          <div className="flex space-x-10 items-center">
            <div>
              <p className="text-[9px] text-gray-950 font-black uppercase mb-1 tracking-widest">总结余</p>
              <p className={`text-2xl font-black tracking-tighter ${
                (allTransactions.filter(t=>t.type==='income').reduce((s,e)=>s+e.amount,0)-allTransactions.filter(t=>t.type==='expense').reduce((s,e)=>s+e.amount,0))>=0 ? 'text-emerald-700' : 'text-rose-700'
              }`}>{formatCurrency(allTransactions.filter(t=>t.type==='income').reduce((s,e)=>s+e.amount,0)-allTransactions.filter(t=>t.type==='expense').reduce((s,e)=>s+e.amount,0))}</p>
            </div>
          </div>
          <button onClick={() => setIsProjectManagerOpen(true)} className="flex items-center space-x-3 bg-gray-950 text-white px-6 py-3 rounded-2xl hover:bg-indigo-700 transition-all shadow-lg active:scale-95 ring-1 ring-white/20">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
            <span className="text-xs font-black uppercase tracking-wider">项目管理</span>
          </button>
        </div>
      </footer>
    </div>
  );
};

export default App;
