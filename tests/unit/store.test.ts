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
