import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  CottageLife,
  destination,
  floor,
  touches,
  world,
  liveStatus,
} from "./cottageLife";
import { drawScene, phaseName } from "./cottageScenes";
import { drawCabin, drawVisitor } from "./cottageArt";
import { save, clock, type Message } from "./store";
import type { Cottage } from "./cottage";

type Props = {
  home: Cottage;
  activity?: Message;
  now: number;
  meal: string;
  showMenu: () => void;
};

export function CottageRoom({ home, activity, now, meal, showMenu }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const visitor = useRef<HTMLCanvasElement>(null);
  const companion = useRef<HTMLButtonElement>(null);
  const [life] = useState(() => new CottageLife(home.player, Date.now()));
  const [choosing, choose] = useState(false);
  const [status, setStatus] = useState(life.status);
  const last = useRef(activity?.t);
  const [view, setView] = useState<{
    name: string;
    joined: boolean;
    phase: string;
  }>();

  useEffect(() => {
    if (activity?.home && last.current !== activity.t)
      life.invite(activity.home, Date.now());
    last.current = activity?.t;
  }, [activity, life]);

  useEffect(() => {
    const el = canvas.current!;
    const brush = el.getContext("2d");
    const hit = companion.current!;
    const sprite = visitor.current!;
    const visitorBrush = sprite.getContext("2d")!;
    const root = sprite.parentElement!;
    const buttons = new Map(
      Array.from(
        root.querySelectorAll<HTMLButtonElement>("[data-stop]"),
        (button) => [button.dataset.stop!, button] as const,
      ),
    );
    let occupied: HTMLButtonElement | undefined;
    function placeVisitor(tick: number) {
      const trip = life.trip;
      const button = life.stop && buttons.get(life.stop);
      for (const [name, item] of buttons) {
        const selected = String(name === life.scene?.name);
        if (item.getAttribute("aria-pressed") !== selected)
          item.setAttribute("aria-pressed", selected);
      }
      if (button !== occupied) {
        occupied?.removeAttribute("data-visiting");
        occupied = button;
        occupied?.setAttribute("data-visiting", "true");
      }
      sprite.hidden = !trip;
      hit.hidden = !!trip || !!life.scene;
      if (!trip) return;
      const bounds = root.getBoundingClientRect();
      const room = el.getBoundingClientRect();
      const anchor = (name?: string) => {
        const icon = name && buttons.get(name)?.querySelector("svg");
        if (icon) {
          const rect = icon.getBoundingClientRect();
          return {
            x: rect.x + rect.width / 2,
            y: rect.y + rect.height + 1,
            scale: 1,
          };
        }
        return {
          x: room.x + (room.width * life.red.position.x) / world.width,
          y: room.y + (room.height * life.red.position.y) / world.height,
          scale: room.width / world.width,
        };
      };
      const from = anchor(trip.route[trip.index - 1]),
        to = anchor(trip.route[trip.index]);
      const p = trip.progress,
        arc = 4 * p * (1 - p);
      const x = from.x + (to.x - from.x) * p - bounds.x;
      const y =
        from.y +
        (to.y - from.y) * p -
        bounds.y -
        arc * (Math.abs(to.x - from.x) * 0.12 + 30);
      const scale = from.scale + (to.scale - from.scale) * p;
      sprite.style.transform =
        "translate(" +
        Math.round(x - 22) +
        "px," +
        Math.round(y - 36) +
        "px) scale(" +
        scale +
        ")";
      drawVisitor(visitorBrush, tick, life.stop, to.x < from.x);
    }
    if (!brush) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let previous = performance.now(),
      frame = -1,
      paused = false;
    let saved = life.blue.position;
    let displayed = "";
    let previousView = "";
    function storePosition() {
      const p = life.blue.position;
      if (p.x === saved.x && p.y === saved.y) return;
      saved = p;
      home.player = { ...p };
      void save();
    }
    function pause() {
      if (paused) return;
      paused = true;
      life.pause();
      sprite.hidden = true;
      occupied?.removeAttribute("data-visiting");
      occupied = undefined;
      liveStatus.delete(home);
      storePosition();
    }
    function hidden() {
      return document.hidden || !el.offsetWidth || !!el.closest("[inert]");
    }
    function paint() {
      if (hidden()) {
        pause();
        return;
      }
      const instant = performance.now(),
        time = Date.now();
      life.tick(time, Math.min(100, instant - previous), reduced.matches);
      paused = false;
      previous = instant;
      const { blue, red } = life;
      if (!blue.path.length) storePosition();
      hit.style.left = (red.position.x / world.width) * 100 + "%";
      hit.style.top =
        ((red.position.y -
          11 -
          Math.round(40 * red.flight * (1 - red.flight))) /
          world.height) *
          100 +
        "%";
      const status = life.status;
      const scene = life.scene;
      const elapsed = scene ? Math.max(0, time - scene.started) : 0;
      const phase = scene ? phaseName(scene.name, elapsed) : "";
      const key = scene ? scene.name + phase + scene.joined : "";
      if (key !== previousView) {
        previousView = key;
        setView(
          scene ? { name: scene.name, joined: scene.joined, phase } : undefined,
        );
        choose(false);
        frame = -1;
      }
      liveStatus.set(
        home,
        scene
          ? scene.name +
              " · " +
              phase +
              (scene.joined ? "（一起）" : "（独自）")
          : status,
      );
      if (displayed !== status) {
        displayed = status;
        setStatus(status);
      }
      const tick = reduced.matches ? 0 : Math.floor(instant / 125);
      placeVisitor(tick);
      // Redraw resting frames at the original pixel animation rate.
      if (
        frame === tick &&
        !life.trip &&
        !red.path.length &&
        !blue.path.length &&
        !reduced.matches
      )
        return;
      frame = tick;
      if (scene) {
        drawScene(
          brush!,
          scene,
          elapsed,
          new Date(time).getHours(),
          reduced.matches,
        );
        return;
      }
      drawCabin(
        brush!,
        new Date(time).getHours(),
        "休息",
        tick,
        life,
        reduced.matches,
      );
    }
    function visibility() {
      if (document.hidden) pause();
      else paint();
    }
    paint();
    const timer = setInterval(paint, reduced.matches ? 125 : 40);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", pause);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pause);
      pause();
    };
  }, [home, life]);
  return (
    <>
      <canvas
        ref={visitor}
        hidden
        className="cabinVisitor"
        width={44}
        height={40}
        aria-hidden="true"
      />
      <div className="cabinStage">
        <div className="cabinViewport">
          <canvas
            className="cabinArt"
            width={world.width}
            height={world.height}
            ref={canvas}
            tabIndex={view ? -1 : 0}
            role="group"
            aria-label={
              view
                ? view.name + "场景 · " + view.phase
                : "点击地板或家具，或用方向键移动蓝色史莱姆"
            }
            data-scene={view?.name}
            data-joined={view?.joined}
            onClick={(event) => {
              choose(false);
              const box = event.currentTarget.getBoundingClientRect();
              life.move(
                destination(
                  ((event.clientX - box.left) * world.width) / box.width,
                  ((event.clientY - box.top) * world.height) / box.height,
                ),
                Date.now(),
              );
            }}
            onKeyDown={(event) => {
              const dirs: Record<string, number[]> = {
                ArrowLeft: [-16, 0],
                ArrowRight: [16, 0],
                ArrowUp: [0, -12],
                ArrowDown: [0, 12],
              };
              const d = dirs[event.key];
              if (!d) return;
              event.preventDefault();
              const p = life.blue.position;
              life.move(floor(p.x + d[0], p.y + d[1]), Date.now());
            }}
          />
          <button
            ref={companion}
            className="cabinCompanion"
            aria-label="和黑红史莱姆互动"
            aria-expanded={choosing}
            onClick={() => choose(!choosing)}
          />
        </div>
        {choosing && (
          <div className="cabinTouch" role="group" aria-label="互动方式">
            {touches.map((kind) => (
              <button
                key={kind}
                onClick={() => {
                  life.touch(kind, Date.now());
                  choose(false);
                }}
              >
                {kind}
              </button>
            ))}
            <button aria-label="取消互动" onClick={() => choose(false)}>
              <X size={15} />
            </button>
          </div>
        )}
      </div>
      <div className="cabinInfo">
        {view ? (
          <>
            <span className="cabinProgress">
              {view.name} · {view.phase}
            </span>
            <button
              className="cabinJoin"
              onClick={() => {
                if (life.scene) life.scene.joined = !life.scene.joined;
              }}
            >
              {view.joined ? "退出参与" : "加入"}
            </button>
            <button
              className="cabinReturn"
              onClick={() => life.leaveScene(Date.now())}
            >
              回小屋
            </button>
          </>
        ) : (
          <>
            <time>{clock(now)}</time>
            <button
              className="cabinStatus"
              aria-label="打开互动选项"
              onClick={() => choose(!choosing)}
            >
              {status} ›
            </button>
            <button onClick={showMenu}>{meal}</button>
          </>
        )}
      </div>
    </>
  );
}
