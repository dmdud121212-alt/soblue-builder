import { describe, it, expect } from 'vitest';
import { parseAsc } from '../../src/export/video';

describe('AAC 설정값 읽기', () => {
  it('44.1kHz 스테레오 / 48kHz 모노', () => {
    expect(parseAsc(new Uint8Array([0x12, 0x10]))).toEqual({ sampleRate: 44100, channels: 2 });
    expect(parseAsc(new Uint8Array([0x11, 0x88]))).toEqual({ sampleRate: 48000, channels: 1 });
  });
});
