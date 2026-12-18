import { useEffect, useMemo, useRef } from 'react';
import { Stage, Layer, Group, Shape, Transformer, Circle } from 'react-konva';
import type Konva from 'konva';
import type { El, PhotoEl, BubbleEl, Slide } from '../core/types';
import { EL_DEFS, drawBgColor, drawOverlays, isBgLayer, photoPanDelta, type Env } from './render';
import { useRevision } from '../core/revision';
import { T } from '../core/tokens';
import { getBubble } from '../bubbles';
import { motionEls, pauseAllExcept } from '../media/clips';

interface Props {
  slide: Slide;
  env: Env;
  width: number;
  height: number;
  scale: number;
  selectedId: string | null;
  /** 일반 사진(배경 아님)도 드래그로 프레임 안 이동 */
  panMode?: boolean;
  onSelect: (id: string | null) => void;
  onChange: (id: string, patch: Partial<El>, key?: string) => void;
  stageRef?: React.MutableRefObject<Konva.Stage | null>;
}

const native = (ctx: Konva.Context) => (ctx as unknown as { _context: CanvasRenderingContext2D })._context;

export default function SlideStage({ slide, env, width, height, scale, selectedId, panMode, onSelect, onChange, stageRef }: Props) {
  const rev = useRevision((s) => s.rev);
  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const localStage = useRef<Konva.Stage | null>(null);
  const selected = slide.elements.find((e) => e.id === selectedId) ?? null;

  useEffect(() => {
    layerRef.current?.batchDraw();
  }, [rev]);

  // 영상·GIF 가 있는 장: 재생하면서 계속 다시 그림 (다른 장의 영상은 멈춤)
  const motion = motionEls(slide);
  const motionKey = motion.map((e) => e.src).join('|');
  useEffect(() => {
    pauseAllExcept(new Set(motion.map((e) => e.src!)));
    if (!motion.length) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 1000 / 30) {
        last = now;
        layerRef.current?.batchDraw();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      pauseAllExcept(new Set());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motionKey]);

  useEffect(() => {
    const tr = trRef.current;
    const stage = localStage.current;
    if (!tr || !stage) return;
    const node = selected ? stage.findOne('#' + selected.id) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  });

  const bgEls = slide.elements.filter(isBgLayer);
  const fgEls = slide.elements.filter((e) => !isBgLayer(e));
  const def = selected ? EL_DEFS[selected.type] : null;
  const fixedFrame = !!selected && (isBgLayer(selected) || !!selected.locked);

  return (
    <Stage
      width={Math.round(width * scale)}
      height={Math.round(height * scale)}
      scaleX={scale}
      scaleY={scale}
      ref={(s) => {
        localStage.current = s;
        if (stageRef) stageRef.current = s;
      }}
      onMouseDown={(e) => e.target === e.target.getStage() && onSelect(null)}
      onTouchStart={(e) => e.target === e.target.getStage() && onSelect(null)}
      style={{ touchAction: 'none' }}
    >
      <Layer ref={layerRef}>
        <Shape listening={false} sceneFunc={(ctx) => drawBgColor(native(ctx), slide, width, height)} />
        {bgEls.map((el) => (
          <ElNode key={el.id} el={el} env={env} scale={scale} selected={el.id === selectedId} pan onSelect={onSelect} onChange={onChange} rev={rev} />
        ))}
        <Shape listening={false} sceneFunc={(ctx) => drawOverlays(native(ctx), slide, width, height)} />
        {fgEls.map((el) => (
          <ElNode
            key={el.id}
            el={el}
            env={env}
            scale={scale}
            selected={el.id === selectedId}
            pan={!!panMode && el.type === 'photo'}
            onSelect={onSelect}
            onChange={onChange}
            rev={rev}
          />
        ))}
        <Transformer
          ref={trRef}
          rotateEnabled={!fixedFrame}
          enabledAnchors={selected && def && !fixedFrame ? def.anchors(selected) : []}
          keepRatio={selected && def ? def.keepRatio(selected) : false}
          flipEnabled={false}
          borderStroke={T.signatureLight}
          borderStrokeWidth={2}
          borderDash={[6, 4]}
          anchorFill="#FFFFFF"
          anchorStroke={T.signature}
          anchorStrokeWidth={2}
          anchorSize={matchMedia('(pointer: coarse)').matches ? 16 : 11}
          rotateAnchorOffset={26}
          rotationSnaps={[0, 90, 180, 270]}
          rotationSnapTolerance={4}
          ignoreStroke
          boundBoxFunc={(o, n) => (Math.abs(n.width) < 24 || Math.abs(n.height) < 24 ? o : n)}
        />
      </Layer>
    </Stage>
  );
}

interface NodeProps {
  el: El;
  env: Env;
  scale: number;
  selected: boolean;
  pan: boolean;
  rev: number;
  onSelect: (id: string | null) => void;
  onChange: (id: string, patch: Partial<El>, key?: string) => void;
}

function ElNode({ el, env, scale, selected, pan, onSelect, onChange, rev }: NodeProps) {
  const def = EL_DEFS[el.type];
  // rev: 폰트/이미지 로드 후 크기 재측정
  const size = useMemo(() => def.measure(el, env), [el, env, rev, def]);
  const panStart = useRef<{ el: PhotoEl; abs: { x: number; y: number } } | null>(null);
  const isPan = pan && el.type === 'photo';
  const draggable = !el.locked && (isPan ? selected : true);

  const select = (e: Konva.KonvaEventObject<Event>) => {
    e.cancelBubble = true;
    onSelect(el.id);
  };

  return (
    <Group
      id={el.id}
      x={el.x}
      y={el.y}
      rotation={el.rotation}
      opacity={el.opacity ?? 1}
      draggable={draggable}
      onMouseDown={select}
      onTouchStart={select}
      onDragStart={(e) => {
        if (isPan) panStart.current = { el: el as PhotoEl, abs: e.target.absolutePosition() };
      }}
      dragBoundFunc={
        isPan
          ? function (this: Konva.Node, pos) {
              const st = panStart.current;
              if (!st) return pos;
              const d = photoPanDelta(st.el, (pos.x - st.abs.x) / scale, (pos.y - st.abs.y) / scale);
              onChange(el.id, d, 'pan');
              return st.abs;
            }
          : undefined
      }
      onDragEnd={(e) => {
        if (isPan) {
          panStart.current = null;
          return;
        }
        onChange(el.id, { x: e.target.x(), y: e.target.y() });
      }}
      onTransformEnd={(e) => {
        const n = e.target;
        const sx = Math.abs(n.scaleX()), sy = Math.abs(n.scaleY());
        n.scaleX(1);
        n.scaleY(1);
        onChange(el.id, { x: n.x(), y: n.y(), rotation: n.rotation(), ...def.applyScale(el, sx, sy) } as Partial<El>);
      }}
    >
      <Shape
        width={size.w}
        height={size.h}
        fill="#000"
        perfectDrawEnabled={false}
        sceneFunc={(ctx) => def.draw(native(ctx), el, env)}
        hitFunc={(ctx, shape) => {
          ctx.beginPath();
          ctx.rect(0, 0, size.w, size.h);
          ctx.closePath();
          ctx.fillStrokeShape(shape);
        }}
      />
      {selected && el.type === 'bubble' && getBubble((el as BubbleEl).shape).tail !== 'none' && (el as BubbleEl).tail && !el.locked && (
        <Circle
          x={(el as BubbleEl).tail!.x}
          y={(el as BubbleEl).tail!.y}
          radius={11 / scale}
          fill={T.signature}
          stroke="#FFFFFF"
          strokeWidth={3 / scale}
          draggable
          onMouseDown={(e) => (e.cancelBubble = true)}
          onTouchStart={(e) => (e.cancelBubble = true)}
          onDragMove={(e) => {
            e.cancelBubble = true;
            onChange(el.id, { tail: { x: e.target.x(), y: e.target.y() } } as Partial<El>, 'tail');
          }}
          onDragEnd={(e) => (e.cancelBubble = true)}
        />
      )}
    </Group>
  );
}
