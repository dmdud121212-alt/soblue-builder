import { create } from 'zustand';

export type Tab = '미디어' | '말풍선' | '글자' | '소블루' | '내 스티커' | '장';
export const TABS: Tab[] = ['미디어', '말풍선', '글자', '소블루', '내 스티커', '장'];

export const useUi = create<{ tab: Tab; panMode: boolean; ratio: 1 | 2; busy: string | null }>(() => ({
  tab: '말풍선',
  panMode: false,
  ratio: 1,
  busy: null,
}));
