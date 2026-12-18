import { describe, it, expect } from 'vitest';
import { BUBBLES, buildBubble } from '../../src/bubbles';
import { TEXTFX } from '../../src/textfx';
import { SLIDE_TEMPLATES, TEMPLATE_SETS } from '../../src/templates';
import { SOBLUE } from '../../src/core/assets';

describe('정의 파일 레지스트리', () => {
  it('기본 말풍선 11종이 path를 만든다', () => {
    const ids = BUBBLES.map((b) => b.id).sort();
    expect(ids).toEqual(
      ['box', 'cute', 'flashback', 'murmur', 'narration1', 'narration2', 'otherworld', 'rage', 'shout', 'speech', 'think'].sort(),
    );
    for (const b of BUBBLES) {
      const parts = buildBubble(b.id, 400, 260, { tail: b.defaultTail(400, 260), rough: 1, seed: 7, sw: 4 });
      if (b.id !== 'murmur') expect(parts.length, b.id).toBeGreaterThan(0); // 아무말은 말풍선 없음
      for (const p of parts) expect(p.d, b.id).not.toMatch(/NaN|undefined/);
    }
  });
  it('글자 스티커 2종', () => {
    expect(TEXTFX.map((f) => f.id).sort()).toEqual(['retro-blue', 'retro-bw']);
  });
  it('템플릿 세트는 모두 5장이고 존재하는 장 종류만 쓴다', () => {
    const kinds = new Set(SLIDE_TEMPLATES.map((t) => t.kind));
    for (const k of ['cover', 'intro', 'scene', 'rating', 'outro', 'coverA', 'coverB', 'dialogue', 'split']) expect(kinds.has(k)).toBe(true);
    for (const s of TEMPLATE_SETS) {
      expect(s.slides.length).toBe(5);
      for (const k of s.slides) expect(kinds.has(k)).toBe(true);
    }
  });
  it('소블루 스티커가 등록돼 있다(글자 없는 버전)', () => {
    expect(SOBLUE.length).toBeGreaterThanOrEqual(12);
  });
});
