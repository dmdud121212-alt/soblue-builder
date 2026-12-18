import { create } from 'zustand';

export type Tab = '미디어' | '말풍선' | '글자' | '소블루' | '내 스티커' | '장';
export const TABS: Tab[] = ['미디어', '말풍선', '글자', '소블루', '내 스티커', '장'];

export const useUi = create<{ tab: Tab; panMode: boolean; ratio: 1 | 2; busy: string | null; ready: File[] | null }>(() => ({
  tab: '말풍선',
  panMode: false,
  ratio: 1,
  busy: null,
  /** 오래 걸린 저장(영상)은 다 만든 뒤 한 번 더 눌러야 공유 창이 열려서, 여기 담아 두고 버튼을 보여 줌 */
  ready: null,
}));
