/** PNG 헤더(IHDR)에서 가로·세로 읽기 */
export function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) if (bytes[i] !== sig[i]) throw new Error('PNG 파일이 아닙니다');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: dv.getUint32(16), height: dv.getUint32(20) };
}

/** 파일명: 작품명_01.png (파일명에 못 쓰는 글자 제거) */
export function slideFileName(title: string, index: number, ext = 'png') {
  const safe = (title || '소블루리뷰').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || '소블루리뷰';
  return `${safe}_${String(index + 1).padStart(2, '0')}.${ext}`;
}
