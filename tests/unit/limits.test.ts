import { describe, it, expect } from 'vitest';
import { clipRange, slideDuration, MAX_CLIP_SEC, fmtTime } from '../../src/media/limits';

describe('영상 길이 3분 제한', () => {
  it('3분 이하 영상은 그대로', () => {
    expect(clipRange(95)).toEqual({ start: 0, len: 95 });
  });
  it('3분 넘는 영상은 3분만 사용', () => {
    expect(clipRange(600)).toEqual({ start: 0, len: MAX_CLIP_SEC });
    expect(clipRange(600, 400)).toEqual({ start: 400, len: 180 });
    expect(clipRange(600, 500)).toEqual({ start: 500, len: 100 });
  });
  it('시작 위치는 영상 안으로', () => {
    expect(clipRange(10, 50).start).toBeLessThan(10);
    expect(clipRange(10, -3).start).toBe(0);
  });
  it('장 길이: 영상 우선, GIF 만 있으면 최소 3초, 최대 3분', () => {
    expect(slideDuration([{ kind: 'video', len: 20 }, { kind: 'gif', len: 2 }])).toBe(20);
    expect(slideDuration([{ kind: 'gif', len: 1.2 }])).toBe(3);
    expect(slideDuration([{ kind: 'video', len: 400 }])).toBe(180);
    expect(slideDuration([])).toBe(0);
  });
  it('시간 표기', () => {
    expect(fmtTime(185)).toBe('3:05');
  });
});
