import { createContext, useContext, useRef, type ReactNode } from "react";
import { Camera, UserRound } from "lucide-react";
import { ownerOf } from "./cards";
import { photo, save } from "./store";

const Picker = createContext<(owner: number) => void>(() => {});

// Use one native file picker for the entire conversation. Open it while the
// second tap still counts as a user gesture on mobile browsers.
export function AvatarPicker({ children }: { children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const owner = useRef(0);
  function select(id: number) {
    owner.current = id;
    input.current?.click();
  }
  return (
    <Picker.Provider value={select}>
      {children}
      <input
        ref={input}
        hidden
        type="file"
        accept="image/*"
        aria-label="选择头像图片"
        onChange={async (e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (!file) return;
          const target = ownerOf(owner.current);
          try {
            target.face = await photo(file, 640);
            save();
          } catch {
            alert("无法读取图片，请换一张试试");
          }
        }}
      />
    </Picker.Provider>
  );
}

export function Face({ p, size = 46 }: { p: { face: string }; size?: number }) {
  if (!p.face)
    return (
      <span className="face" style={{ width: size, height: size, background: "none", display: "inline-grid", placeItems: "center" }}>
        <UserRound aria-hidden="true" size={size * 0.56} strokeWidth={1.25} />
      </span>
    );
  const i = Number(p.face);
  return (
    <span
      className="face"
      style={{
        width: size,
        height: size,
        ...(isNaN(i)
          ? {
              backgroundImage: "url(" + p.face + ")",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {
              backgroundPosition:
                (i % 3) * 50 + "% " + Math.floor(i / 3) * 50 + "%",
            }),
      }}
    />
  );
}

export function Avatar({
  owner,
  size = 46,
  plain = false,
  onProfile,
}: {
  owner: number;
  size?: number;
  plain?: boolean;
  onProfile?: (owner: number) => void;
}) {
  const select = useContext(Picker);
  const last = useRef(-Infinity);
  const target = ownerOf(owner);
  const whose = owner < 0 ? "我" : target.name || "角色";
  const label = onProfile ? "查看" + whose + "的资料" : "更换" + whose + "的头像";
  return (
    <button
      type="button"
      className={plain ? "plainAvatar" : "avatarButton"}
      title={"双击" + label}
      aria-label={label}
      onClick={(e) => {
        // Touch browsers may send two individual clicks without a dblclick.
        // A keyboard or assistive technology activation has detail zero.
        const now = performance.now();
        if (e.detail === 0 || e.detail === 2 || now - last.current <= 400) {
          last.current = -Infinity;
          if (onProfile) onProfile(owner);
          else select(owner);
        } else last.current = now;
      }}
    >
      <Face p={target} size={size} />
    </button>
  );
}
export function AvatarField({ owner }: { owner: number }) {
  const select = useContext(Picker);
  return (
    <div className="avatarField">
      <Avatar owner={owner} size={58} plain />
      <button type="button" className="soft" onClick={() => select(owner)}>
        <Camera size={17} />
        更换头像
      </button>
    </div>
  );
}
