// 紀錄板：玩家角色與生死、女巫藥水狀態。只顯示給上帝看，不能調整。

import { roleLabel } from "../game/engine";
import type { GameState, Player } from "../game/types";

function PlayerCard({ p }: { p: Player }) {
  return (
    <div
      className={`player-item ${p.alive ? "" : "dead"}`}
      role="group"
      aria-label={`${p.name} ${roleLabel(p)} ${p.alive ? "存活" : "已出局"}`}
    >
      <div className="player-name">{p.name}</div>
      <div className={`player-role ${p.role == null ? "unknown" : ""}`}>{roleLabel(p)}</div>
    </div>
  );
}

export function PlayerBoard({ players, potions }: {
  players: Player[];
  potions: GameState["potions"];
}) {
  // 左右兩欄：左欄 1 號到人數/2（無條件進位），右欄接著到最後一位
  const half = Math.ceil(players.length / 2);
  const leftCol = players.slice(0, half);
  const rightCol = players.slice(half);
  return (
    <section className="panel order-2 lg:order-1" aria-label="［紀錄板］玩家角色與生死">
      <h2 className="mb-3">［紀錄板］玩家角色與生死</h2>
      <div className="mt-2 grid grid-cols-2 items-start gap-2">
        <div className="grid content-start gap-2">
          {leftCol.map((p) => <PlayerCard key={p.id} p={p} />)}
        </div>
        <div className="grid content-start gap-2">
          {rightCol.map((p) => <PlayerCard key={p.id} p={p} />)}
        </div>
      </div>
      <div className="hint-line">綠底＝存活、淡紅底＝出局。<br />角色開局先是「未知」，第一晚辨認時自動填入。</div>

      <hr className="my-3.5 border-0 border-t border-[#2d3546]" />
      <h2 className="mb-3">女巫藥水狀態</h2>
      <div className="flex flex-wrap gap-2">
        <span className={`status-pill ${potions.antidote ? "on" : ""}`}>解藥：{potions.antidote ? "可用" : "已用完"}</span>
        <span className={`status-pill ${potions.poison ? "on" : ""}`}>毒藥：{potions.poison ? "可用" : "已用完"}</span>
      </div>
      <div className="hint-line">女巫全程不能自救。</div>
    </section>
  );
}

/* ---------- 流程面板 ---------- */
