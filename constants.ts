
import { Child, Holiday } from './types';

export const CHILDREN: Child[] = [
  { id: 'child1', name: '大宝', color: 'bg-indigo-500', secondaryColor: 'bg-indigo-50' },
  { id: 'child2', name: '二宝', color: 'bg-rose-500', secondaryColor: 'bg-rose-50' }
];

export const HOLIDAYS: Holiday[] = [
  { date: '01-01', name: '元旦' },
  { date: '05-01', name: '劳动节' },
  { date: '06-01', name: '儿童节' },
  { date: '10-01', name: '国庆节' },
  { date: '12-25', name: '圣诞节' }
  // Note: Lunar holidays usually require a library, for this demo we'll use a few fixed-date ones.
];

export const DAYS_OF_WEEK = ['日', '一', '二', '三', '四', '五', '六'];
