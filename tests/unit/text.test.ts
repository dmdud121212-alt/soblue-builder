import { describe, it, expect } from 'vitest';
import { parseMarkup, plainText, resolveText, findFields } from '../../src/core/text';

describe('텍스트 마크업', () => {
  it('*강조*는 강조색 런이 된다', () => {
    const runs = parseMarkup('오늘의 *작품* 리뷰', '#1E3FD8');
    expect(runs.map((r) => r.text).join('')).toBe('오늘의 작품 리뷰');
    expect(runs.find((r) => r.text === '작품')?.color).toBe('#1E3FD8');
    expect(plainText('오늘의 *작품*')).toBe('오늘의 작품');
  });
  it('[필드]와 페이지 번호를 채운다', () => {
    expect(resolveText('[작품명] {{page}}/{{total}}', { 작품명: '미생' }, 2, 5)).toBe('미생 02/05');
    expect(findFields('[작품명] · [플랫폼] · [작품명]')).toEqual(['작품명', '플랫폼']);
  });
});
