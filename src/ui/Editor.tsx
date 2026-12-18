import { useEffect, useRef, useState } from "react";
import { MAX_SLIDES, type El } from "../core/types";
import { useProject } from "../store/project";
import { useSaveState } from "../store/persist";
import SlideStage from "../canvas/SlideStage";
import { LogoFace, Toast, toast, useViewport } from "./common";
import { TABS, useUi, type Tab } from "./uiState";
import { useEnv } from "./panels/shared";
import SelectionBar from "./panels/SelectionBar";
import MediaPanel from "./panels/MediaPanel";
import BubblePanel from "./panels/BubblePanel";
import TextPanel from "./panels/TextPanel";
import SobluePanel from "./panels/SobluePanel";
import MyStickerPanel from "./panels/MyStickerPanel";
import SlidesPanel, { AddSlideModal } from "./panels/SlidesPanel";
import { useSlideDrag, dragClass } from "./slideDrag";
import {
  download,
  projectTitle,
  slideFile,
  allFiles,
  notes,
  zipAll,
} from "../export/export";
import type { Project } from "../core/types";

const SHORT: Record<string, string> = {
  cover: "표지",
  coverA: "표지A",
  coverB: "표지B",
  intro: "소개",
  scene: "명장면",
  dialogue: "대사",
  split: "분할",
  rating: "평점",
  outro: "마지막",
};

function tabFor(el: El): Tab {
  switch (el.type) {
    case "photo":
      return "미디어";
    case "bubble":
      return "말풍선";
    case "sticker":
      return el.src.startsWith("up:") ? "내 스티커" : "소블루";
    default:
      return "글자";
  }
}

function Preview({ width }: { width: number }) {
  const project = useProject((s) => s.project)!;
  const slideIndex = useProject((s) => s.slideIndex);
  const selectedId = useProject((s) => s.selectedId);
  const panMode = useUi((s) => s.panMode);
  const env = useEnv(true);
  const slide = project.slides[slideIndex];
  const scale = width / project.width;
  const st = useProject.getState();
  return (
    <div
      className="frame"
      style={{ width: width + 4, height: project.height * scale + 4 }}
    >
      <SlideStage
        slide={slide}
        env={env}
        width={project.width}
        height={project.height}
        scale={scale}
        selectedId={selectedId}
        panMode={panMode}
        onSelect={st.select}
        onChange={st.update}
      />
    </div>
  );
}

function TabBody({ tab }: { tab: Tab }) {
  const sel = useProject(
    (s) =>
      s.project?.slides[s.slideIndex]?.elements.find(
        (e) => e.id === s.selectedId,
      ) ?? null,
  );
  return (
    <div className="sheet-body">
      {sel && <SelectionBar el={sel} />}
      {tab === "미디어" && <MediaPanel />}
      {tab === "말풍선" && <BubblePanel />}
      {tab === "글자" && <TextPanel />}
      {tab === "소블루" && <SobluePanel />}
      {tab === "내 스티커" && <MyStickerPanel />}
      {tab === "장" && <SlidesPanel />}
    </div>
  );
}

function Tabs() {
  const tab = useUi((s) => s.tab);
  return (
    <div className="tabs" role="tablist">
      {TABS.map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={tab === t}
          className={tab === t ? "on" : ""}
          onClick={() => useUi.setState({ tab: t })}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

function useExport() {
  const project = useProject((s) => s.project)!;
  const slideIndex = useProject((s) => s.slideIndex);
  const ratio = useUi((s) => s.ratio);
  const busy = useUi((s) => s.busy);
  const run = async (label: string, fn: () => Promise<void>) => {
    if (useUi.getState().busy) return;
    useUi.setState({ busy: label });
    try {
      await fn();
    } catch (e) {
      console.error(e);
      toast("저장 중 문제가 생겼어요: " + (e as Error).message);
    } finally {
      useUi.setState({ busy: null });
    }
  };
  const prog = (m: string) => useUi.setState({ busy: m });
  const deliver = async (files: File[], started: number) => {
    const msg = notes.splice(0).join("\n");
    if (msg) toast(msg);
    const nav = navigator as Navigator & {
      canShare?: (d: ShareData) => boolean;
    };
    if (!matchMedia("(pointer: coarse)").matches) {
      // PC: 바로 다운로드
      await saveFiles(files, project);
      if (!msg)
        toast(
          files.length === 1
            ? `${files[0].name} 저장`
            : `${files.length}개 ZIP 저장`,
        );
      return;
    }
    // 폰: 금방 끝났으면 바로 공유 창, 오래 걸렸으면(영상) 공유 창이 막히므로 버튼을 한 번 더 누르게 함
    if (Date.now() - started < 4000 && nav.canShare?.({ files })) {
      try {
        await nav.share({ files, title: projectTitle(project) });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    useUi.setState({ ready: files });
  };
  return {
    busy,
    current: () =>
      run("만드는 중…", async () => {
        const t0 = Date.now();
        const f = await slideFile(project, slideIndex, ratio, prog);
        await deliver([f], t0);
      }),
    all: () =>
      run("만드는 중…", async () => {
        const t0 = Date.now();
        const files = await allFiles(project, ratio, prog);
        await deliver(files, t0);
      }),
    zip: () =>
      run("ZIP 만드는 중…", async () => {
        const z = await zipAll(project, ratio, prog);
        await download(z, zipName(project));
        const msg = notes.splice(0).join("\n");
        toast(msg || "ZIP 저장 완료");
      }),
  };
}

async function saveFiles(files: File[], p: Project) {
  if (files.length === 1) return download(files[0], files[0].name);
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f);
  await download(await zip.generateAsync({ type: "blob" }), zipName(p));
}

const zipName = (p: Project) =>
  `${projectTitle(p).replace(/[\\/:*?"<>|\s]+/g, "_")}.zip`;

/** 다 만든 파일: 공유(사진 앱·인스타) 또는 다운로드 */
function Ready() {
  const files = useUi((s) => s.ready);
  const project = useProject((s) => s.project);
  if (!files || !project) return null;
  const close = () => useUi.setState({ ready: null });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const canShare =
    !!nav.canShare?.({ files }) && matchMedia("(pointer: coarse)").matches;
  const videos = files.filter((f) => !f.type.startsWith("image/")).length;
  return (
    <div
      className="modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label="저장 준비 완료"
      onClick={close}
    >
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: "0 0 6px" }}>저장 준비 완료</h3>
        <p className="hint" style={{ margin: "0 0 12px" }}>
          {files.length === 1
            ? files[0].name
            : `${files.length}개 파일 (사진 ${files.length - videos} · 영상 ${videos})`}
        </p>
        <div className="row wrap" style={{ gap: 8 }}>
          {canShare && (
            <button
              className="btn primary"
              onClick={async () => {
                try {
                  await nav.share({ files, title: projectTitle(project) });
                  close();
                } catch (e) {
                  if ((e as Error).name !== "AbortError")
                    toast("공유 창을 열 수 없어요. 다운로드로 저장해 주세요");
                }
              }}
            >
              사진에 저장 · 공유
            </button>
          )}
          <button
            className={canShare ? "btn" : "btn primary"}
            onClick={async () => {
              await saveFiles(files, project);
              toast("저장했어요");
              close();
            }}
          >
            {files.length === 1 ? "다운로드" : "ZIP 으로 다운로드"}
          </button>
          <button className="btn ghost" onClick={close}>
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

function UndoRedo() {
  const canUndo = useProject((s) => s.past.length > 0);
  const canRedo = useProject((s) => s.future.length > 0);
  const st = useProject.getState();
  return (
    <>
      <button
        className="icon-btn"
        style={{ width: 36 }}
        disabled={!canUndo}
        onClick={st.undo}
        aria-label="되돌리기"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#111"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h11a5 5 0 010 10h-3" />
        </svg>
      </button>
      <button
        className="icon-btn"
        style={{ width: 36 }}
        disabled={!canRedo}
        onClick={st.redo}
        aria-label="다시 실행"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#111"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 14l5-5-5-5" />
          <path d="M20 9H9a5 5 0 000 10h3" />
        </svg>
      </button>
    </>
  );
}

/** 지금 장 복제·삭제 (삭제는 되돌리기로 복구 가능) */
function slideActions() {
  const st = useProject.getState();
  return {
    duplicate: () => {
      const i = st.slideIndex;
      if (!st.duplicateSlide(i))
        toast(`최대 ${MAX_SLIDES}장까지 만들 수 있어요`);
      else toast(`${i + 1}장을 복제했어요 → ${i + 2}장`);
    },
    remove: () => {
      const p = st.project!;
      if (p.slides.length <= 1) return toast("마지막 한 장은 지울 수 없어요");
      const i = st.slideIndex;
      st.deleteSlide(i);
      toast(`${i + 1}장을 삭제했어요 · 되돌리기(↶)로 살릴 수 있어요`);
    },
  };
}

function SlideChips({ onAdd }: { onAdd: () => void }) {
  const project = useProject((s) => s.project)!;
  const slideIndex = useProject((s) => s.slideIndex);
  const strip = useRef<HTMLDivElement>(null);
  const drag = useSlideDrag(strip, "x", (f, t) =>
    useProject.getState().reorderSlide(f, t),
  );
  const act = slideActions();
  useEffect(() => {
    strip.current
      ?.querySelector(".chip.on")
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [slideIndex]);
  const n = project.slides.length;
  return (
    <div className="m-strip-wrap">
      <div
        className={`m-strip${drag.from !== null ? " is-dragging" : ""}`}
        ref={strip}
      >
        {project.slides.map((s, i) => (
          <button
            key={s.id}
            className={`chip ${i === slideIndex ? "on" : ""}${dragClass(drag, i)}`}
            onClick={() => useProject.getState().setSlideIndex(i)}
            aria-label={`${i + 1}장 ${s.name} (꾹 눌러서 끌면 순서 바꾸기)`}
            {...drag.itemProps(i)}
          >
            <span>{i + 1}</span>
            <small>{SHORT[s.kind] ?? s.name}</small>
          </button>
        ))}
        <button
          className="chip add"
          onClick={onAdd}
          disabled={n >= MAX_SLIDES}
          aria-label="장 추가"
        >
          +
        </button>
      </div>
      <div className="m-strip-acts">
        <button
          className="chip act"
          onClick={act.duplicate}
          disabled={n >= MAX_SLIDES}
          aria-label={`${slideIndex + 1}장 복제`}
        >
          <CopyIcon />
          <small>복제</small>
        </button>
        <button
          className="chip act del"
          onClick={act.remove}
          disabled={n <= 1}
          aria-label={`${slideIndex + 1}장 삭제`}
        >
          <TrashIcon />
          <small>삭제</small>
        </button>
      </div>
    </div>
  );
}

function CopyIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="8" y="8" width="12" height="12" />
      <path d="M16 8V4H4v12h4" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </svg>
  );
}

function PcSlideList({ onAdd }: { onAdd: () => void }) {
  const project = useProject((s) => s.project)!;
  const slideIndex = useProject((s) => s.slideIndex);
  const list = useRef<HTMLDivElement>(null);
  const drag = useSlideDrag(list, "y", (f, t) =>
    useProject.getState().reorderSlide(f, t),
  );
  const act = slideActions();
  const n = project.slides.length;
  return (
    <div className="pc-slides" ref={list}>
      <div className="cnt">
        게시물 구성 {n} / {MAX_SLIDES}장
      </div>
      {project.slides.map((s, i) => (
        <button
          key={s.id}
          className={`slide-btn ${i === slideIndex ? "on" : ""}${dragClass(drag, i)}`}
          onClick={() => useProject.getState().setSlideIndex(i)}
          title="끌어서 순서 바꾸기"
          {...drag.itemProps(i)}
        >
          <span className="grip" aria-hidden="true">
            ⋮⋮
          </span>
          <span className="n">{i + 1}</span>
          <span className="t">{s.name}</span>
        </button>
      ))}
      <button className="add-slide" disabled={n >= MAX_SLIDES} onClick={onAdd}>
        + 장 추가
      </button>
      <div className="slide-acts">
        <button
          className="btn sm"
          onClick={act.duplicate}
          disabled={n >= MAX_SLIDES}
        >
          <CopyIcon /> {slideIndex + 1}장 복제
        </button>
        <button className="btn sm del" onClick={act.remove} disabled={n <= 1}>
          <TrashIcon /> {slideIndex + 1}장 삭제
        </button>
      </div>
      <div className="hint">장을 끌어서 순서를 바꿀 수 있어요</div>
    </div>
  );
}

function Busy() {
  const busy = useUi((s) => s.busy);
  return busy ? (
    <div className="toast" role="status">
      {busy}
    </div>
  ) : null;
}

function MobileEditor({ onBack }: { onBack: () => void }) {
  const project = useProject((s) => s.project)!;
  const slideIndex = useProject((s) => s.slideIndex);
  const tab = useUi((s) => s.tab);
  const vp = useViewport();
  const ex = useExport();
  const [adding, setAdding] = useState(false);
  const maxW = Math.min(vp.w - 64, 440);
  const maxH = Math.max(240, vp.h - 56 - 24 - 70 - 330);
  const h = Math.min(maxW * 1.25, maxH);
  const w = Math.round(h * 0.8);
  return (
    <div className="m-editor">
      <div className="m-header">
        <button className="icon-btn" onClick={onBack} aria-label="뒤로">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#111"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="m-title">
          <LogoFace size={30} />
          <span className="t">{projectTitle(project)}</span>
          <span style={{ color: "#1E3FD8" }}>
            {slideIndex + 1}/{project.slides.length}
          </span>
        </div>
        <div className="row" style={{ gap: 0 }}>
          <UndoRedo />
          <button
            className="btn primary"
            style={{ padding: "0 14px", marginLeft: 4 }}
            onClick={ex.current}
            disabled={!!ex.busy}
          >
            저장
          </button>
        </div>
      </div>
      <div className="m-preview">
        <Preview width={w} />
      </div>
      <SlideChips onAdd={() => setAdding(true)} />
      <div className="m-sheet">
        <Tabs />
        <TabBody tab={tab} />
        <div className="m-foot">
          <button
            className="btn primary big"
            onClick={ex.all}
            disabled={!!ex.busy}
          >
            {project.slides.length}장 전체 저장
          </button>
        </div>
      </div>
      {adding && <AddSlideModal onClose={() => setAdding(false)} />}
      <Busy />
      <Ready />
      <Toast />
    </div>
  );
}

function PcEditor({
  onBack,
  onNav,
}: {
  onBack: () => void;
  onNav: (r: string) => void;
}) {
  const project = useProject((s) => s.project)!;
  const slideIndex = useProject((s) => s.slideIndex);
  const tab = useUi((s) => s.tab);
  const ratio = useUi((s) => s.ratio);
  const save = useSaveState();
  const vp = useViewport();
  const ex = useExport();
  const [adding, setAdding] = useState(false);
  const availW = vp.w - 220 - 180 - 480 - 64;
  const availH = vp.h - 64 - 56;
  const w = Math.max(280, Math.min(availW, availH * 0.8));
  const slide = project.slides[slideIndex];
  return (
    <div className="pc">
      <nav className="pc-nav" aria-label="메뉴">
        <div className="pc-brand">
          <LogoFace size={44} />
          <div>
            <span className="name">SOBLUE</span>
            <small>말풍선 리뷰 빌더</small>
          </div>
        </div>
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
        >
          홈 · 템플릿
        </a>
        <a href="#" className="on" onClick={(e) => e.preventDefault()}>
          리뷰 편집
        </a>
        <a
          href="#/assets"
          onClick={(e) => {
            e.preventDefault();
            onNav("#/assets");
          }}
        >
          소블루 에셋 확인
        </a>
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
        >
          최근 작업
        </a>
        <div className="foot">
          {save.saving
            ? "저장 중…"
            : save.savedAt
              ? `자동 저장됨 · ${new Date(save.savedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}`
              : "자동 저장 켜짐"}
          <br />
          단축키: Delete 삭제
          <br />
          ⌘/Ctrl+Z 되돌리기 · 방향키 이동
        </div>
      </nav>
      <PcSlideList onAdd={() => setAdding(true)} />
      <div className="pc-panel">
        <Tabs />
        <TabBody tab={tab} />
      </div>
      <div className="pc-main">
        <div className="pc-top">
          <span className="info">
            미리보기 ·{" "}
            <b>
              {project.width * ratio}×{project.height * ratio}
            </b>{" "}
            · {slideIndex + 1}장 {slide.name}
          </span>
          <div className="row" style={{ gap: 8 }}>
            <UndoRedo />
            <button className="btn" onClick={ex.current} disabled={!!ex.busy}>
              이 장 저장
            </button>
            <button
              className="btn primary"
              onClick={ex.zip}
              disabled={!!ex.busy}
            >
              전체 ZIP
            </button>
          </div>
        </div>
        <div className="pc-stage">
          <Preview width={Math.round(w)} />
        </div>
      </div>
      {adding && <AddSlideModal onClose={() => setAdding(false)} />}
      <Busy />
      <Ready />
      <Toast />
    </div>
  );
}

export default function Editor({
  onBack,
  onNav,
}: {
  onBack: () => void;
  onNav: (r: string) => void;
}) {
  const vp = useViewport();
  const selectedId = useProject((s) => s.selectedId);

  // 선택한 요소에 맞는 탭으로
  useEffect(() => {
    const s = useProject.getState();
    const el = s.project?.slides[s.slideIndex]?.elements.find(
      (e) => e.id === selectedId,
    );
    if (el) useUi.setState({ tab: tabFor(el) });
  }, [selectedId]);

  // 단축키
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      )
        return;
      const s = useProject.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        s.redo();
        return;
      }
      const id = s.selectedId;
      if (!id) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        s.remove(id);
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        s.duplicate(id);
      } else if (e.key === "Escape") s.select(null);
      else if (e.key.startsWith("Arrow")) {
        const el = s.project?.slides[s.slideIndex].elements.find(
          (x) => x.id === id,
        );
        if (!el || el.locked) return;
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0;
        const dy = e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0;
        s.update(id, { x: el.x + dx, y: el.y + dy }, "nudge");
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  return vp.w >= 1024 ? (
    <PcEditor onBack={onBack} onNav={onNav} />
  ) : (
    <MobileEditor onBack={onBack} />
  );
}
