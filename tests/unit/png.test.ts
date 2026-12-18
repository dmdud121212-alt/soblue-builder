import { describe, it, expect } from 'vitest';
import { PNG } from 'pngjs';
import { pngSize, slideFileName } from '../../src/export/png';

describe('PNG 해상도 확인', () => {
  it('IHDR에서 1080×1350을 읽는다', () => {
    const png = new PNG({ width: 1080, height: 1350 });
    const buf = PNG.sync.write(png);
    expect(pngSize(new Uint8Array(buf))).toEqual({ width: 1080, height: 1350 });
  });
  it('2배 추출(2160×2700)도 읽는다', () => {
    const buf = PNG.sync.write(new PNG({ width: 2160, height: 2700 }));
    expect(pngSize(new Uint8Array(buf))).toEqual({ width: 2160, height: 2700 });
  });
  it('PNG가 아니면 오류', () => {
    expect(() => pngSize(new Uint8Array(32))).toThrow();
  });
  it('파일명은 작품명_01.png 형식', () => {
    expect(slideFileName('나의 아저씨', 0)).toBe('나의_아저씨_01.png');
    expect(slideFileName('a/b:c', 14)).toBe('a_b_c_15.png');
    expect(slideFileName('', 2)).toBe('소블루리뷰_03.png');
  });
});
