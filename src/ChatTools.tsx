import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { Globe, Plug, Boxes, ScanLine } from "lucide-react";
import { sharedLinks } from "./Sidebar";
import "./chatTools.css";

export function ChatTools({
  open,
  dismiss,
  navigate,
}: {
  open: boolean;
  dismiss: () => void;
  navigate: (title: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const startY = useRef(0);
  const distance = useRef(0);
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    if (open) {
      sheet.showModal();
      sheet.querySelector(".toolActions")!.scrollTop = 0;
    } else {
      sheet.close();
    }
  }, [open]);

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const sheet = dialog.current!;
    delete sheet.dataset.dragging;
    sheet.style.removeProperty("--pull");
    if (
      event.type === "pointerup" &&
      distance.current >= sheet.offsetHeight * 0.2
    )
      dismiss();
  }

  return (
    <dialog
      ref={dialog}
      id="extraTools"
      className="extraTools"
      aria-label="聊天工具"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="toolSheet">
        <button
          className="toolGrip"
          aria-label="收起聊天工具"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            startY.current = event.clientY;
            distance.current = 0;
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            distance.current = Math.max(0, event.clientY - startY.current);
            const sheet = dialog.current!;
            sheet.dataset.dragging = "";
            sheet.style.setProperty("--pull", distance.current + "px");
          }}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClick={(event) => {
            if (!event.detail || distance.current < 5) dismiss();
          }}
        />
        <div className="toolActions">
          <div className="toolShortcuts">
            {(
              [
                ["联网搜索", Globe],
                ["MCP 设置", Plug],
                ["模型", Boxes],
                ["他的视角", ScanLine],
              ] as const
            ).map(([title, Icon]) => (
              <button
                key={title}
                onClick={() =>
                  navigate(title === "模型" ? "API 与模型设置" : title)
                }
              >
                <span>
                  <Icon />
                </span>
                {title}
              </button>
            ))}
          </div>
          {sharedLinks.map(([title, Icon]) => (
            <button key={title} onClick={() => navigate(title)}>
              <Icon />
              {title}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
