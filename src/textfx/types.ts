export interface FxPalette {
  /** 하프톤 채움 (점 색 / 바탕 색) */
  dot: string;
  dotBg: string;
  /** 점 반지름 (칸 크기 배수, 기본 0.3) */
  dotR?: number;
  outline: string;
  /** 압출 레이어: 가까운 쪽부터 [색, 깊이 비율] */
  extrude: [string, number][];
}

export interface TextFxPreset {
  id: string;
  name: string;
  order: number;
  family: string;
  weight: number;
  palettes: Record<string, FxPalette>;
  defaults: {
    fontSize: number;
    depth: number;
    dot: number;
    outline: number;
    rotation: number;
    lineHeight: number;
    palette: string;
    dirX: number;
    dirY: number;
    subColor: string;
    skew: number;
    stagger: number;
  };
  letterSpacing: number;
}
