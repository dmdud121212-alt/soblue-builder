import { SOBLUE, assetUrlSync } from '../core/assets';

/** 운영자 확인용: 시트에서 잘라 낸 소블루 스티커 (글자 없는 버전) */
export default function AssetsPage({ onBack }: { onBack: () => void }) {
  return (
    <div className="home">
      <div className="home-head">
        <button className="btn sm" onClick={onBack}>← 홈</button>
        <div style={{ flex: 1 }}>
          <span className="name" style={{ fontSize: 20 }}>소블루 에셋 확인</span>
          <small>scripts/slice-soblue.ts 결과 · 투명 배경 · 대사 글자 없음</small>
        </div>
      </div>
      <p className="hint" style={{ margin: '16px' }}>
        체크무늬 = 투명 영역. 흰 배경이 남았거나 지워야 할 획이 있으면 원본 PNG 를 src/assets/soblue/ 에 넣고 manifest.json 을 맞춰 주세요 (2단계 지우개 브러시로도 손볼 수 있어요).
      </p>
      {(['포즈', '얼굴'] as const).map((tag) => (
        <div key={tag}>
          <h2>{tag === '포즈' ? '포즈' : '표정'} ({SOBLUE.filter((a) => a.tags[0] === tag).length})</h2>
          <div className="sticker-grid" style={{ margin: '0 16px', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {SOBLUE.filter((a) => a.tags[0] === tag).map((a) => (
              <figure key={a.key} style={{ margin: 0, border: '2px solid #111', background: '#fff' }}>
                <div className="checker" style={{ aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
                  <img src={assetUrlSync(a.key)} alt={a.name} style={{ maxWidth: '100%', maxHeight: '100%' }} />
                </div>
                <figcaption style={{ padding: '6px 8px', fontSize: 13 }}>
                  <b>{a.name}</b>
                  <br />
                  <small style={{ color: '#555' }}>{a.key} · {a.w}×{a.h}</small>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      ))}
      <div style={{ margin: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div style={{ background: '#2a2a2a', padding: 16, border: '2px solid #111' }}>
          <img src={assetUrlSync('soblue:pose-flower')} alt="어두운 배경 위 미리보기" style={{ width: '100%' }} />
        </div>
        <div style={{ background: '#F5F4EF', padding: 16, border: '2px solid #111' }}>
          <img src={assetUrlSync('soblue:pose-cake')} alt="밝은 배경 위 미리보기" style={{ width: '100%' }} />
        </div>
      </div>
    </div>
  );
}
