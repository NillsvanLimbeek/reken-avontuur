/* eslint-disable */
// @ts-nocheck
import { useState, useEffect, useCallback, useRef } from "react";

// ─── Persistent storage ────────────────────────────────────────────────────────
const STORAGE_KEY = "mathAdventure_v2";
const loadSave = async (): Promise<SaveData | null> => {
  try { const r = await window.storage.get(STORAGE_KEY); return r ? JSON.parse(r.value) : null; }
  catch {
    try { const r = localStorage.getItem(STORAGE_KEY); return r ? JSON.parse(r) : null; } catch { return null; }
  }
};
const writeSave = async (data: SaveData) => {
  try { await window.storage.set(STORAGE_KEY, JSON.stringify(data)); }
  catch { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { } }
};

// ─── World + boss config ───────────────────────────────────────────────────────
const WORLDS = [
  { id: 0, name: "Snoepkoning", emoji: "🍭", bg: "#ff6b9d", accent: "#ffec4f", sky: "#ffe0f0", questionsToUnlock: 0, maxNum: 5, ops: ["+"], boss: { name: "Suikerheks", emoji: "🧙‍♀️", hp: 3, color: "#d63384" } },
  { id: 1, name: "Jungletempel", emoji: "🌴", bg: "#2d8a4e", accent: "#ffd700", sky: "#c8f0d0", questionsToUnlock: 10, maxNum: 10, ops: ["+", "-"], boss: { name: "Steengolem", emoji: "🗿", hp: 3, color: "#5a6a4a" } },
  { id: 2, name: "Ruimtestation", emoji: "🚀", bg: "#1a1a4e", accent: "#00e5ff", sky: "#0d0d2b", questionsToUnlock: 25, maxNum: 15, ops: ["+", "-"], boss: { name: "Alienheerser", emoji: "👽", hp: 3, color: "#007aaa" } },
  { id: 3, name: "Draaksberg", emoji: "🐉", bg: "#8b1a1a", accent: "#ff6600", sky: "#3d0000", questionsToUnlock: 50, maxNum: 20, ops: ["+", "-"], boss: { name: "Vuurdraak", emoji: "🐲", hp: 3, color: "#cc3300" } },
  { id: 4, name: "Bevroren Toendra", emoji: "🧊", bg: "#1a4a6e", accent: "#a8e6ff", sky: "#c8eeff", questionsToUnlock: 80, maxNum: 25, ops: ["+", "-"], boss: { name: "IJsreus", emoji: "👹", hp: 3, color: "#1a6a9e" } },
  { id: 5, name: "Piratenbaai", emoji: "🏴", bg: "#3a2a1a", accent: "#f5c842", sky: "#7ab3cc", questionsToUnlock: 110, maxNum: 30, ops: ["+", "-"], boss: { name: "De Kraken", emoji: "🐙", hp: 3, color: "#6a3a1a" } },
  { id: 6, name: "Wolkenkasteel", emoji: "☁️", bg: "#7a5af8", accent: "#ffffff", sky: "#ddd6fe", questionsToUnlock: 150, maxNum: 35, ops: ["+", "-"], boss: { name: "Stormheer", emoji: "👑", hp: 3, color: "#5a3ad8" } },
];

const BOSS_START_Q = 7; // last 3 questions (index 7,8,9) are boss fight

const CHARACTERS = ["🐱", "🐸", "🐼", "🦊", "🐨", "🦁", "🐯", "🐻"];

// ─── Problem generator ─────────────────────────────────────────────────────────
function makeProblem(world) {
  const op = world.ops[Math.floor(Math.random() * world.ops.length)];
  let a = Math.floor(Math.random() * world.maxNum) + 1;
  let b = Math.floor(Math.random() * world.maxNum) + 1;
  if (op === "-" && b > a) [a, b] = [b, a];
  const answer = op === "+" ? a + b : a - b;
  const wrong = new Set();
  while (wrong.size < 3) {
    const d = Math.floor(Math.random() * 5) + 1;
    const w = Math.random() < 0.5 ? answer + d : Math.max(0, answer - d);
    if (w !== answer) wrong.add(w);
  }
  return { a, b, op, answer, choices: [...wrong, answer].sort(() => Math.random() - 0.5) };
}

// ─── Particles ─────────────────────────────────────────────────────────────────
function Particles({ active }) {
  const [particles, setParticles] = useState([]);
  useEffect(() => {
    if (!active) return;
    setParticles(Array.from({ length: 18 }, (_, i) => ({
      id: i, x: 50 + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 6, vy: -(Math.random() * 5 + 3),
      emoji: ["⭐", "✨", "🌟", "💫"][Math.floor(Math.random() * 4)],
      size: Math.random() * 14 + 10,
    })));
    const t = setTimeout(() => setParticles([]), 1200);
    return () => clearTimeout(t);
  }, [active]);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {particles.map(p => (
        <div key={p.id} style={{
          position: "absolute", left: `${p.x}%`, top: "40%", fontSize: p.size, lineHeight: 1,
          animation: `particleFly 1.1s ease-out forwards`,
          "--vx": `${p.vx * 30}px`, "--vy": `${p.vy * 30}px`,
        }}>{p.emoji}</div>
      ))}
    </div>
  );
}

// ─── Star bar ──────────────────────────────────────────────────────────────────
function StarBar({ current, total }) {
  return (
    <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} style={{
          fontSize: 20, filter: i < current ? "none" : "grayscale(1) opacity(0.35)",
          transform: i < current ? "scale(1.15)" : "scale(1)", transition: "all 0.3s",
        }}>⭐</span>
      ))}
    </div>
  );
}

// ─── Boss Health Bar ───────────────────────────────────────────────────────────
function BossHealthBar({ boss, hp, maxHp }) {
  const pct = Math.max(0, (hp / maxHp) * 100);
  const barColor = pct > 60 ? "#4cff7a" : pct > 30 ? "#ffcc00" : "#ff4444";
  return (
    <div style={{ width: "100%", maxWidth: 460 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <span style={{ color: "#fff", fontSize: 14 }}>{boss.emoji} <b>{boss.name}</b></span>
        <span style={{ color: barColor, fontSize: 13 }}>❤️ {hp} / {maxHp}</span>
      </div>
      <div style={{
        background: "rgba(0,0,0,0.4)", borderRadius: 20, height: 18, overflow: "hidden",
        border: "2px solid rgba(255,255,255,0.2)"
      }}>
        <div style={{
          background: `linear-gradient(90deg, ${barColor}, ${barColor}bb)`,
          height: "100%", borderRadius: 20, width: `${pct}%`,
          transition: "width 0.5s cubic-bezier(.4,2,.6,1)",
          boxShadow: `0 0 10px ${barColor}`,
        }} />
      </div>
    </div>
  );
}

// ─── Boss Display ──────────────────────────────────────────────────────────────
function BossDisplay({ boss, hit, defeated }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, position: "relative" }}>
      <div style={{
        fontSize: 80, lineHeight: 1,
        animation: defeated ? "bossDefeated 0.9s forwards" : hit ? "bossHit 0.4s" : "bossBob 2s ease-in-out infinite",
        filter: defeated ? "grayscale(1) opacity(0.25)" : "drop-shadow(0 0 16px rgba(255,80,80,0.7))",
        transition: "filter 0.4s",
      }}>{boss.emoji}</div>
      {hit && !defeated && (
        <div style={{
          position: "absolute", top: -10, left: "50%", transform: "translateX(-50%)",
          color: "#ff4444", fontSize: 22, fontWeight: "bold",
          animation: "damageFloat 0.7s ease-out forwards", whiteSpace: "nowrap"
        }}>
          💥 -1 LP
        </div>
      )}
      {defeated && (
        <div style={{ color: "#ffec4f", fontSize: 18, animation: "damageFloat 0.9s ease-out forwards" }}>
          ⭐ VERSLAGEN! ⭐
        </div>
      )}
    </div>
  );
}

// ─── World Map ─────────────────────────────────────────────────────────────────
function WorldMap({ save, onSelectWorld, character, onChangeCharacter }) {
  return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(160deg,#1a1a3e 0%,#2d1b69 100%)",
      display: "flex", flexDirection: "column", alignItems: "center",
      fontFamily: "'Fredoka One', cursive", padding: "24px 16px",
    }}>
      <div style={{ color: "#ffec4f", fontSize: 28, marginBottom: 4, textShadow: "0 2px 8px #ff6b00" }}>
        ✨ Reken Avontuur ✨
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 2 }}>
        <div style={{ fontSize: 40 }}>{character}</div>
        <button onClick={onChangeCharacter} style={{
          background: "rgba(255,255,255,0.1)", border: "2px solid rgba(255,255,255,0.25)",
          borderRadius: 12, padding: "4px 10px", color: "#ccc", fontSize: 12,
          cursor: "pointer", fontFamily: "'Fredoka One', cursive",
        }}>✏️ Wijzigen</button>
      </div>
      <div style={{ color: "#aaa", fontSize: 14, marginBottom: 8 }}>
        Totaal beantwoord: <b style={{ color: "#ffec4f" }}>{save.totalAnswered}</b> &nbsp;|&nbsp;
        Topscore: <b style={{ color: "#ffec4f" }}>{save.highScore}</b>
      </div>
      <div style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
        {WORLDS.map((w) => {
          const unlocked = save.totalAnswered >= w.questionsToUnlock;
          const stars = save.worldStars?.[w.id] ?? 0;
          const bossSlain = save.bossDefeated?.[w.id] ?? false;
          // For locked worlds: progress toward unlock
          const prevThreshold = w.questionsToUnlock === 0 ? 0 : (WORLDS[w.id - 1]?.questionsToUnlock ?? 0);
          const progressPct = w.questionsToUnlock === 0 ? 100
            : Math.min(100, ((save.totalAnswered - prevThreshold) / (w.questionsToUnlock - prevThreshold)) * 100);
          const needed = Math.max(0, w.questionsToUnlock - save.totalAnswered);
          return (
            <button key={w.id} onClick={() => unlocked && onSelectWorld(w)} disabled={!unlocked}
              style={{
                background: unlocked ? `linear-gradient(120deg, ${w.bg}, ${w.accent}33)` : "linear-gradient(120deg,#2a2a2a,#1a1a1a)",
                border: unlocked ? `3px solid ${w.accent}` : "3px solid #444",
                borderRadius: 20, padding: "16px 20px", cursor: unlocked ? "pointer" : "not-allowed",
                display: "flex", alignItems: "center", gap: 14,
                boxShadow: unlocked ? `0 4px 20px ${w.bg}88` : "none",
                transition: "transform 0.15s", opacity: unlocked ? 1 : 0.8,
              }}
              onMouseEnter={e => unlocked && (e.currentTarget.style.transform = "scale(1.03)")}
              onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
            >
              <span style={{ fontSize: 36, filter: unlocked ? "none" : "grayscale(1) opacity(0.5)" }}>{w.emoji}</span>
              <div style={{ flex: 1, textAlign: "left" }}>
                <div style={{ color: unlocked ? "#fff" : "#999", fontSize: 18, display: "flex", alignItems: "center", gap: 8 }}>
                  {unlocked ? w.name : `🔒 ${w.name}`}
                  {bossSlain && <span style={{ fontSize: 13, color: "#ffec4f" }}>☠️ Baas verslagen!</span>}
                </div>
                {unlocked ? (
                  <>
                    <div style={{ color: w.accent, fontSize: 12 }}>
                      {`Tot ${w.maxNum} · Baas: ${w.boss.emoji} ${w.boss.name}`}
                    </div>
                    <StarBar current={stars} total={5} />
                  </>
                ) : (
                  <>
                    <div style={{ color: "#ff9944", fontSize: 13, marginBottom: 5 }}>
                      Nog {needed} antwoord{needed !== 1 ? "en" : ""} om te ontgrendelen!
                    </div>
                    <div style={{ background: "rgba(255,255,255,0.1)", borderRadius: 20, height: 8, overflow: "hidden" }}>
                      <div style={{
                        background: "linear-gradient(90deg,#ff9944,#ffec4f)",
                        height: "100%", borderRadius: 20,
                        width: `${progressPct}%`,
                        boxShadow: "0 0 6px #ff994488",
                      }} />
                    </div>
                    <div style={{ color: "#666", fontSize: 11, marginTop: 3 }}>
                      {save.totalAnswered} / {w.questionsToUnlock} antwoorden
                    </div>
                  </>
                )}
              </div>
              {unlocked && <span style={{ fontSize: 22, color: "#fff" }}>▶</span>}
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 16, color: "#666", fontSize: 12 }}>Beantwoord sommen om nieuwe werelden te openen!</div>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fredoka+One&display=swap');`}</style>
    </div>
  );
}

// ─── Game Screen ───────────────────────────────────────────────────────────────
function GameScreen({ world, save, character, onGameOver, onBack }) {
  const TOTAL_Q = 10;
  const BOSS_MAX_HP = world.boss.hp;

  const [score, setScore] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [problem, setProblem] = useState(() => makeProblem(world));
  const [chosen, setChosen] = useState(null);
  const [phase, setPhase] = useState("question");
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [celebrate, setCelebrate] = useState(false);
  const [shake, setShake] = useState(false);
  const [bossHp, setBossHp] = useState(BOSS_MAX_HP);
  const [bossHit, setBossHit] = useState(false);
  const [bossDefeated, setBossDefeated] = useState(false);
  const timeoutRef = useRef();

  const isBossFight = qIndex >= BOSS_START_Q;

  const advance = useCallback((correct) => {
    const nextQ = qIndex + 1;
    if (nextQ >= TOTAL_Q || (!correct && lives <= 1)) {
      setPhase("gameover");
      return;
    }
    setQIndex(nextQ);
    setProblem(makeProblem(world));
    setChosen(null);
    setPhase("question");
  }, [qIndex, lives, world]);

  const handleChoice = (c) => {
    if (phase !== "question") return;
    setChosen(c);
    const correct = c === problem.answer;

    if (correct) {
      const bonus = streak >= 2 ? 2 : 1;
      setScore(s => s + bonus);
      setStreak(s => s + 1);
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 1200);

      if (isBossFight) {
        const newHp = bossHp - 1;
        setBossHp(newHp);
        setBossHit(true);
        setTimeout(() => setBossHit(false), 450);
        if (newHp <= 0) {
          setBossDefeated(true);
          setPhase("feedback");
          timeoutRef.current = setTimeout(() => advance(true), 1800);
          return;
        }
      }
    } else {
      setLives(l => l - 1);
      setStreak(0);
      setShake(true);
      setTimeout(() => setShake(false), 600);
    }

    setPhase("feedback");
    timeoutRef.current = setTimeout(() => advance(correct), 1100);
  };

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  // ── Game Over / Victory screen ───────────────────────────────────────────────
  if (phase === "gameover") {
    const stars = Math.min(5, Math.floor(score / 2));
    const isHigh = score > (save.highScore ?? 0);
    const slain = bossHp <= 0;
    return (
      <div style={{
        minHeight: "100vh", background: `linear-gradient(160deg,${world.sky},${world.bg})`,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        fontFamily: "'Fredoka One', cursive", padding: 24, gap: 10,
      }}>
        <div style={{ fontSize: 72 }}>{slain ? "🏆" : character}</div>
        <div style={{ fontSize: 30, color: "#fff", textShadow: `0 2px 10px ${world.accent}`, textAlign: "center" }}>
          {slain ? `${world.boss.name} verslagen!` : score >= 8 ? "Geweldig! 🎉" : score >= 5 ? "Goed gedaan! 😊" : "Blijf oefenen! 💪"}
        </div>
        {slain && <div style={{ fontSize: 60 }}>{world.boss.emoji}</div>}
        <div style={{ fontSize: 22, color: world.accent }}>Score: {score} / {TOTAL_Q}</div>
        {isHigh && <div style={{ fontSize: 18, color: "#ffec4f" }}>🏆 Nieuw topscore!</div>}
        <StarBar current={stars} total={5} />
        <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
          <button onClick={() => onGameOver(score, world.id, stars, slain)}
            style={{
              background: world.accent, color: "#222", border: "none", borderRadius: 16,
              padding: "14px 28px", fontSize: 18, cursor: "pointer", fontFamily: "'Fredoka One', cursive"
            }}>
            🗺 Wereldkaart
          </button>
          <button onClick={() => {
            setScore(0); setQIndex(0); setLives(3); setStreak(0);
            setBossHp(BOSS_MAX_HP); setBossDefeated(false); setBossHit(false);
            setProblem(makeProblem(world)); setChosen(null); setPhase("question");
          }} style={{
            background: world.bg, color: "#fff", border: `2px solid ${world.accent}`,
            borderRadius: 16, padding: "14px 28px", fontSize: 18, cursor: "pointer",
            fontFamily: "'Fredoka One', cursive"
          }}>
            🔄 Opnieuw spelen
          </button>
        </div>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Fredoka+One&display=swap');`}</style>
      </div>
    );
  }

  // ── Playing screen ───────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight: "100vh",
      background: isBossFight
        ? `radial-gradient(ellipse at center, #3a0a0a 0%, #1a0505 100%)`
        : `linear-gradient(160deg,${world.sky} 0%,${world.bg} 100%)`,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
      fontFamily: "'Fredoka One', cursive", padding: "16px", position: "relative", overflow: "hidden",
    }}>
      {isBossFight && (
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: `radial-gradient(ellipse at 50% 30%, ${world.boss.color}22 0%, transparent 70%)`
        }} />
      )}

      <Particles active={celebrate} />

      {/* Header */}
      <div style={{ width: "100%", maxWidth: 460, display: "flex", justifyContent: "space-between", alignItems: "center", zIndex: 1 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "#fff", fontSize: 24, cursor: "pointer" }}>←</button>
        <div style={{
          color: isBossFight ? "#ff6666" : "#fff", fontSize: 16,
          fontWeight: isBossFight ? "bold" : "normal",
          textShadow: isBossFight ? "0 0 10px #ff0000" : "none",
        }}>
          {isBossFight ? "⚔️ BAASGEVECHT!" : `${world.emoji} ${world.name}`}
        </div>
        <div style={{ color: world.accent, fontSize: 18 }}>
          {"❤️".repeat(lives)}{"🖤".repeat(Math.max(0, 3 - lives))}
        </div>
      </div>

      {/* Progress bar or Boss HP bar */}
      <div style={{ width: "100%", maxWidth: 460, zIndex: 1 }}>
        {isBossFight ? (
          <BossHealthBar boss={world.boss} hp={bossHp} maxHp={BOSS_MAX_HP} />
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", color: "#fff", fontSize: 13, marginBottom: 4 }}>
              <span>Vraag {qIndex + 1} / {TOTAL_Q}</span>
              <span>⭐ {score}{streak >= 2 ? ` 🔥×${streak}` : ""}</span>
            </div>
            <div style={{ background: "rgba(0,0,0,0.25)", borderRadius: 20, height: 10, overflow: "hidden" }}>
              <div style={{
                background: world.accent, height: "100%", borderRadius: 20,
                width: `${(qIndex / TOTAL_Q) * 100}%`, transition: "width 0.5s"
              }} />
            </div>
          </>
        )}
      </div>

      {/* Boss or Hero */}
      <div style={{ zIndex: 1 }}>
        {isBossFight
          ? <BossDisplay boss={world.boss} hit={bossHit} defeated={bossDefeated} />
          : <div style={{ fontSize: 52, lineHeight: 1 }}>{character}</div>
        }
      </div>

      {/* Problem card */}
      <div style={{
        background: isBossFight ? "rgba(60,0,0,0.65)" : "rgba(255,255,255,0.15)",
        backdropFilter: "blur(10px)", borderRadius: 32, padding: "22px 32px",
        maxWidth: 460, width: "100%", textAlign: "center",
        border: isBossFight ? "2px solid #ff444455" : "2px solid rgba(255,255,255,0.1)",
        boxShadow: isBossFight ? "0 8px 32px #ff000033" : `0 8px 32px ${world.bg}88`,
        animation: shake ? "shakeBig 0.5s" : "none",
        zIndex: 1,
      }}>
        {isBossFight && (
          <div style={{ color: "#ff9999", fontSize: 12, marginBottom: 6 }}>
            {character} — Geef het juiste antwoord om schade te doen!
          </div>
        )}
        <div style={{ color: "#fff", fontSize: 44, letterSpacing: 4, fontWeight: "bold" }}>
          {problem.a} {problem.op} {problem.b} = ?
        </div>
      </div>

      {/* Answer buttons */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, width: "100%", maxWidth: 460, zIndex: 1 }}>
        {problem.choices.map((c, i) => {
          let bg = isBossFight ? "#6b0000" : world.accent;
          let color = isBossFight ? "#ffbbbb" : "#222";
          let border = isBossFight ? "2px solid #ff444466" : "none";
          if (chosen !== null) {
            if (c === problem.answer) { bg = "#4cff7a"; color = "#003300"; border = "none"; }
            else if (c === chosen) { bg = "#ff4c4c"; color = "#fff"; border = "none"; }
            else { bg = "rgba(255,255,255,0.08)"; color = "#777"; border = "none"; }
          }
          return (
            <button key={i} onClick={() => handleChoice(c)} style={{
              background: bg, color, border, borderRadius: 20, padding: "20px", fontSize: 28,
              cursor: chosen ? "default" : "pointer",
              fontFamily: "'Fredoka One', cursive",
              boxShadow: chosen === null ? "0 4px 12px rgba(0,0,0,0.35)" : "none",
              transition: "all 0.25s",
            }}
              onMouseEnter={e => chosen === null && (e.currentTarget.style.transform = "scale(1.06)")}
              onMouseLeave={e => chosen === null && (e.currentTarget.style.transform = "scale(1)")}
            >{c}</button>
          );
        })}
      </div>

      {streak >= 2 && (
        <div style={{ color: world.accent, fontSize: 15, textAlign: "center", zIndex: 1 }}>
          🔥 {streak} op rij! +2 per antwoord!
        </div>
      )}
      <div style={{ height: 8 }} />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka+One&display=swap');
        @keyframes particleFly {
          0%   { transform:translate(0,0) scale(1); opacity:1; }
          100% { transform:translate(var(--vx),var(--vy)) scale(0.3); opacity:0; }
        }
        @keyframes shakeBig {
          0%,100%{transform:translateX(0)} 20%{transform:translateX(-12px)}
          40%{transform:translateX(12px)} 60%{transform:translateX(-8px)} 80%{transform:translateX(8px)}
        }
        @keyframes bossBob {
          0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)}
        }
        @keyframes bossHit {
          0%,100%{transform:translateX(0) scale(1)}
          25%{transform:translateX(-14px) scale(0.93)}
          75%{transform:translateX(14px) scale(0.93)}
        }
        @keyframes bossDefeated {
          0%  {transform:scale(1) rotate(0deg); opacity:1}
          40% {transform:scale(1.3) rotate(-15deg); opacity:0.7}
          100%{transform:scale(0.1) rotate(30deg); opacity:0}
        }
        @keyframes damageFloat {
          0%  {transform:translateX(-50%) translateY(0); opacity:1}
          100%{transform:translateX(-50%) translateY(-50px); opacity:0}
        }
      `}</style>
    </div>
  );
}

// ─── Character Picker ──────────────────────────────────────────────────────────
function CharacterPicker({ onPick }) {
  return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(160deg,#1a1a3e,#2d1b69)",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      fontFamily: "'Fredoka One', cursive", gap: 16, padding: 24,
    }}>
      <div style={{ fontSize: 32, color: "#ffec4f", textShadow: "0 2px 10px #ff6b00" }}>✨ Reken Avontuur ✨</div>
      <div style={{ color: "#ccc", fontSize: 18 }}>Kies je held!</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
        {CHARACTERS.map(c => (
          <button key={c} onClick={() => onPick(c)} style={{
            background: "rgba(255,255,255,0.08)", border: "2px solid rgba(255,255,255,0.2)",
            borderRadius: 20, padding: 16, fontSize: 44, cursor: "pointer", transition: "transform 0.15s",
          }}
            onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.2)")}
            onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
          >{c}</button>
        ))}
      </div>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fredoka+One&display=swap');`}</style>
    </div>
  );
}

// ─── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [save, setSave] = useState(null);
  const [character, setCharacter] = useState(null);
  const [screen, setScreen] = useState("loading");
  const [activeWorld, setActiveWorld] = useState(null);

  useEffect(() => {
    loadSave().then(s => {
      if (s) { setSave(s); setCharacter(s.character); setScreen("map"); }
      else setScreen("pick");
    });
  }, []);

  const handlePickCharacter = async (c) => {
    const newSave = save
      ? { ...save, character: c }
      : { character: c, totalAnswered: 0, highScore: 0, worldStars: {}, bossDefeated: {} };
    await writeSave(newSave);
    setSave(newSave);
    setCharacter(c);
    setScreen("map");
  };

  const handleGameOver = async (score, worldId, stars, bossSlain) => {
    const updated = {
      ...save,
      totalAnswered: (save.totalAnswered ?? 0) + 10,
      highScore: Math.max(save.highScore ?? 0, score),
      worldStars: { ...save.worldStars, [worldId]: Math.max(save.worldStars?.[worldId] ?? 0, stars) },
      bossDefeated: { ...(save.bossDefeated ?? {}), [worldId]: bossSlain || (save.bossDefeated?.[worldId] ?? false) },
    };
    await writeSave(updated);
    setSave(updated);
    setActiveWorld(null);
    setScreen("map");
  };

  if (screen === "loading") return (
    <div style={{
      minHeight: "100vh", background: "#1a1a3e", display: "flex", alignItems: "center",
      justifyContent: "center", color: "#fff", fontFamily: "'Fredoka One',cursive", fontSize: 24
    }}>
      Laden...
    </div>
  );

  if (screen === "pick") return <CharacterPicker onPick={handlePickCharacter} />;

  if (screen === "game" && activeWorld) return (
    <GameScreen world={activeWorld} save={save} character={character}
      onGameOver={handleGameOver} onBack={() => setScreen("map")} />
  );

  return (
    <WorldMap save={save} character={character}
      onSelectWorld={w => { setActiveWorld(w); setScreen("game"); }}
      onChangeCharacter={() => setScreen("pick")} />
  );
}
