import { describe, it, expect } from 'vitest';
import { useProject, newProject } from '../../src/store/project';
import { MAX_SLIDES } from '../../src/core/types';

describe('장 추가 제한', () => {
  it('기본 5장, 최대 15장', () => {
    const p = newProject('basic');
    expect(p.slides.length).toBe(5);
    expect(p.width).toBe(1080);
    expect(p.height).toBe(1350);
    useProject.getState().load(p);
    let ok = 0;
    for (let i = 0; i < 20; i++) if (useProject.getState().addSlide('scene')) ok++;
    expect(ok).toBe(MAX_SLIDES - 5);
    expect(useProject.getState().project!.slides.length).toBe(15);
  });
});

describe('장 순서 바꾸기 · 복제 · 삭제', () => {
  it('끌어서 옮기면 순서가 바뀌고 보던 장을 계속 본다', () => {
    useProject.getState().load(newProject('basic'));
    const st = () => useProject.getState();
    const ids = st().project!.slides.map((s) => s.id);
    st().setSlideIndex(1);
    st().reorderSlide(0, 3);
    expect(st().project!.slides.map((s) => s.id)).toEqual([ids[1], ids[2], ids[3], ids[0], ids[4]]);
    expect(st().project!.slides[st().slideIndex].id).toBe(ids[1]);
    st().reorderSlide(4, 0);
    expect(st().project!.slides[0].id).toBe(ids[4]);
    st().undo();
    st().undo();
    expect(st().project!.slides.map((s) => s.id)).toEqual(ids);
  });
  it('복제는 바로 뒤에, 삭제는 한 장 남을 때까지', () => {
    useProject.getState().load(newProject('basic'));
    const st = () => useProject.getState();
    const first = st().project!.slides[0];
    expect(st().duplicateSlide(0)).toBe(true);
    const copy = st().project!.slides[1];
    expect(copy.id).not.toBe(first.id);
    expect(copy.elements.length).toBe(first.elements.length);
    expect(st().slideIndex).toBe(1);
    for (let i = 0; i < 10; i++) st().deleteSlide(0);
    expect(st().project!.slides.length).toBe(1);
  });
});

describe('빈 장', () => {
  it('장 추가에서 빈 장을 고르면 아무것도 없는 흰 화면', () => {
    useProject.getState().load(newProject('basic'));
    expect(useProject.getState().addSlide('blank')).toBe(true);
    const s = useProject.getState().project!.slides[5];
    expect(s.kind).toBe('blank');
    expect(s.elements.length).toBe(0);
    expect(s.bg.color).toBe('#FFFFFF');
  });
});

describe('릴스 9:16', () => {
  it('1080×1920 으로 만들고, 내용은 가운데로 · 끝에 붙은 사진은 끝까지', async () => {
    const { makeSlide } = await import('../../src/templates');
    const p = newProject('basic', 'reels');
    expect([p.width, p.height]).toEqual([1080, 1920]);
    const feed = makeSlide('cover');
    const reels = makeSlide('cover', 1920);
    const photo = reels.elements.find((e) => e.type === 'photo') as { y: number; h: number };
    expect(photo.y).toBe(0);
    expect(photo.h).toBe(1920);
    const fe = feed.elements.find((e) => e.type === 'logo')!;
    const re = reels.elements.find((e) => e.type === 'logo')!;
    expect(re.y - fe.y).toBe(285);
    useProject.getState().load(p);
    useProject.getState().addSlide('scene');
    const added = useProject.getState().project!.slides.at(-1)!;
    expect((added.elements.find((e) => e.type === 'photo') as { h: number }).h).toBe(1920);
  });
});
