// 共用操作元件：點選目標的 chips、第一晚辨認身分的選人框。
// 只負責畫面與點選事件，狀態變更交給 engine 的 toggleIdentify 等函式。

import { assignedCount, needIdentify, roleLabel } from "../game/engine";
import { COMPOSITION, WOLF_ROLES, type Role } from "../game/roles";
import type { GameState, Player, Target } from "../game/types";

export function TargetChips({ value, candidates, noneLabel, danger, onPick }: {
  value: Target;
  candidates: Player[];
  noneLabel: string | null;
  danger: boolean;
  onPick: (value: number | "none") => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {candidates.map((p) => (
        <button
          key={p.id}
          type="button"
          className={`chip ${danger ? "danger" : ""} ${value === p.id ? "selected" : ""}`}
          aria-pressed={value === p.id}
          onClick={() => onPick(p.id)}
        >
          {p.name}<span className="chip-role">{roleLabel(p)}</span>
        </button>
      ))}
      {noneLabel && (
        <button
          type="button"
          className={`chip ${value === "none" ? "selected" : ""}`}
          aria-pressed={value === "none"}
          onClick={() => onPick("none")}
        >
          {noneLabel}
        </button>
      )}
    </div>
  );
}

// 第一晚辨認：點玩家＝他是這個角色（紀錄板同步填入），再點一次取消辨認。

export function IdentifyRows({ game, roles, onToggle }: {
  game: GameState;
  roles: Role[];
  onToggle: (playerId: number, role: Role) => void;
}) {
  const alive = game.players.filter((p) => p.alive);
  return (
    <div className="grid gap-3">
      {roles.map((role) => {
        const need = COMPOSITION[role];
        const got = assignedCount(game, role);
        return (
          <div key={role}>
            <div className="mb-1.5 text-sm font-bold">
              👀 誰是{role}？（需選 {need} 人，已選 {got} 人{got >= need ? " ✅" : ""}）
            </div>
            <div className="flex flex-wrap gap-2">
              {alive.map((p) => {
                const selected = p.role === role;
                const disabled = !selected && (p.role != null || got >= need);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`chip ${selected ? "selected" : ""}`}
                    aria-pressed={selected}
                    aria-label={`辨認 ${p.name} 是${role}`}
                    disabled={disabled}
                    onClick={() => onToggle(p.id, role)}
                  >
                    {p.name}<span className="chip-role">{roleLabel(p)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
// 單一角色的辨認框（第一晚各階段先辨認、再選行動目標）

export function IdentifyBox({ game, role, extra, onToggle }: {
  game: GameState;
  role: Role;
  extra?: string;
  onToggle: (playerId: number, role: Role) => void;
}) {
  return (
    <div className="action-box mb-3">
      <div className="mb-2 text-sm font-bold">🔍 辨認身分</div>
      <IdentifyRows game={game} roles={[role]} onToggle={onToggle} />
      <div className="hint-line">
        {!needIdentify(game, role)
          ? `已辨認：${game.players.filter((p) => p.role === role).map((p) => p.name).join("、")}，紀錄板已同步填入。點錯可以再點一次取消重選。${extra ?? ""}`
          : `喊他睜眼後，點出誰是${role}，紀錄板會自動填入。${extra ?? ""}`}
      </div>
    </div>
  );
}
// 狼人階段的辨認框：點出跟狼隊一起睜眼的狼，並標明每隻的狼種

export function WolfIdentifyBox({ game, onToggle }: {
  game: GameState;
  onToggle: (playerId: number, role: Role) => void;
}) {
  const allDone = WOLF_ROLES.every((r) => !needIdentify(game, r));
  return (
    <div className="action-box mb-3">
      <div className="mb-2 text-sm font-bold">🔍 辨認狼隊（點出所有狼，並標狼種）</div>
      <IdentifyRows game={game} roles={WOLF_ROLES} onToggle={onToggle} />
      <div className="hint-line">
        {allDone
          ? "狼隊已辨認完，紀錄板已同步填入。點錯可以再點一次取消重選。"
          : "狼人們睜眼確認同伴時，依狼種逐一點出是誰；全部點齊才能選今晚襲擊誰。"}
      </div>
    </div>
  );
}
