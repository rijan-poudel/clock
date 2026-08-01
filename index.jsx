import { css, React } from "uebersicht";
const { useState, useEffect, useRef, useCallback } = React;

/* ==========================================================================
   LIQUID CLOCK — a lock-screen-style clock you can drag anywhere and
   customize entirely by right-clicking it. No config file editing needed;
   everything below is just the factory defaults for first launch.
   ========================================================================== */

const DEFAULT_SETTINGS = {
  accent: "blue",      // "blue" | "red" | "mono"
  size: "lg",          // "sm" | "md" | "lg"
  format: 24,           // 12 | 24
  showDate: true,
  glass: "light",       // "off" | "light" | "heavy"
};

const DEFAULT_POS = { x: 120, y: 120 };

const POS_KEY = "liquid-clock:pos";
const SETTINGS_KEY = "liquid-clock:settings";

const ACCENTS = {
  blue: "#0A84FF",
  red: "#FF453A",
  mono: "rgba(255,255,255,0.55)",
};

const SIZES = { sm: 64, md: 92, lg: 128 };

export const refreshFrequency = 1000;

// Übersicht only re-renders widgets when a command completes; without one the
// clock would render once and freeze.
export const command = "date";

export const className = `
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif;
  -webkit-font-smoothing: antialiased;
`;

const loadJSON = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
};

const saveJSON = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const card = (glass, dragging) => css`
  position: absolute;
  pointer-events: auto;
  cursor: ${dragging ? "grabbing" : "grab"};
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding: 28px 44px;
  border-radius: 32px;
  user-select: none;
  transition: box-shadow 0.2s ease;

  background: ${glass === "off"
    ? "transparent"
    : glass === "heavy"
    ? "rgba(255,255,255,0.10)"
    : "rgba(255,255,255,0.07)"};
  -webkit-backdrop-filter: ${glass === "off"
    ? "none"
    : `blur(${glass === "heavy" ? 46 : 30}px) saturate(180%)`};
  backdrop-filter: ${glass === "off"
    ? "none"
    : `blur(${glass === "heavy" ? 46 : 30}px) saturate(180%)`};
  border: ${glass === "off" ? "none" : "1px solid rgba(255,255,255,0.22)"};
  box-shadow: ${glass === "off"
    ? "none"
    : `0 12px 40px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.35), inset 0 0 0 1px rgba(255,255,255,0.05)`};
`;

const dateStyle = (accent) => css`
  font-size: 15px;
  font-weight: 590;
  letter-spacing: 0.3px;
  color: rgba(255,255,255,0.75);
  margin-bottom: 4px;
  text-shadow: 0 1px 6px rgba(0,0,0,0.3);
`;

const timeStyle = (size) => css`
  font-size: ${size}px;
  font-weight: 200;
  letter-spacing: -2px;
  line-height: 1;
  color: #fff;
  text-shadow: 0 2px 20px rgba(0,0,0,0.4);
  font-variant-numeric: tabular-nums;
`;

const ampmStyle = (accent) => css`
  font-size: 15px;
  font-weight: 600;
  margin-left: 8px;
  color: ${ACCENTS[accent]};
  vertical-align: super;
`;

/* ---------------------------- context menu ---------------------------- */

const menuWrap = css`
  position: absolute;
  pointer-events: auto;
  min-width: 210px;
  padding: 6px;
  border-radius: 14px;
  background: rgba(40,40,42,0.7);
  -webkit-backdrop-filter: blur(30px) saturate(180%);
  backdrop-filter: blur(30px) saturate(180%);
  border: 1px solid rgba(255,255,255,0.12);
  box-shadow: 0 12px 32px rgba(0,0,0,0.45);
  font-size: 13px;
  color: #fff;
  z-index: 9999;
`;

const menuLabel = css`
  padding: 6px 12px 4px;
  font-size: 11px;
  font-weight: 600;
  color: rgba(255,255,255,0.4);
  text-transform: uppercase;
  letter-spacing: 0.4px;
`;

const menuSep = css`
  height: 1px;
  margin: 4px 6px;
  background: rgba(255,255,255,0.12);
`;

const menuItem = (active) => css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  background: transparent;
  &:hover {
    background: #0A84FF;
  }
`;

const swatch = (color) => css`
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: ${color};
  border: 1px solid rgba(255,255,255,0.4);
`;

const MenuItem = ({ label, active, onClick, leading }) => (
  <div className={menuItem(active)} onClick={onClick}>
    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
      {leading}
      {label}
    </span>
    {active && <span>✓</span>}
  </div>
);

const LiquidClock = () => {
  const [settings, setSettings] = useState(() =>
    loadJSON(SETTINGS_KEY, DEFAULT_SETTINGS)
  );
  const [pos, setPos] = useState(() => loadJSON(POS_KEY, DEFAULT_POS));
  const [dragging, setDragging] = useState(false);
  const [menu, setMenu] = useState(null); // { x, y } or null

  const dragOffset = useRef({ dx: 0, dy: 0 });

  useEffect(() => saveJSON(SETTINGS_KEY, settings), [settings]);
  useEffect(() => saveJSON(POS_KEY, pos), [pos]);

  const onMouseDown = useCallback(
    (e) => {
      if (e.button !== 0) return;
      setMenu(null);
      dragOffset.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
      setDragging(true);
    },
    [pos]
  );

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      setPos({
        x: e.clientX - dragOffset.current.dx,
        y: e.clientY - dragOffset.current.dy,
      });
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menu]);

  const onContextMenu = (e) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY });
  };

  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));

  const now = new Date();
  let h = now.getHours();
  const m = now.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  if (settings.format === 12) {
    h = h % 12;
    h = h === 0 ? 12 : h;
  }
  const pad = (n) => String(n).padStart(2, "0");
  const dateStr = now
    .toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div>
      <div
        className={card(settings.glass, dragging)}
        style={{ left: pos.x, top: pos.y }}
        onMouseDown={onMouseDown}
        onContextMenu={onContextMenu}
      >
        {settings.showDate && <div className={dateStyle(settings.accent)}>{dateStr}</div>}
        <div className={timeStyle(SIZES[settings.size])}>
          {pad(h)}:{pad(m)}
          {settings.format === 12 && <span className={ampmStyle(settings.accent)}>{ampm}</span>}
        </div>
      </div>

      {menu && (
        <div className={menuWrap} style={{ left: menu.x, top: menu.y }}>
          <div className={menuLabel}>Accent Color</div>
          <MenuItem
            label="Blue"
            leading={<span className={swatch(ACCENTS.blue)} />}
            active={settings.accent === "blue"}
            onClick={() => update({ accent: "blue" })}
          />
          <MenuItem
            label="Red"
            leading={<span className={swatch(ACCENTS.red)} />}
            active={settings.accent === "red"}
            onClick={() => update({ accent: "red" })}
          />
          <MenuItem
            label="Monochrome"
            leading={<span className={swatch(ACCENTS.mono)} />}
            active={settings.accent === "mono"}
            onClick={() => update({ accent: "mono" })}
          />

          <div className={menuSep} />
          <div className={menuLabel}>Size</div>
          <MenuItem label="Small" active={settings.size === "sm"} onClick={() => update({ size: "sm" })} />
          <MenuItem label="Medium" active={settings.size === "md"} onClick={() => update({ size: "md" })} />
          <MenuItem label="Large" active={settings.size === "lg"} onClick={() => update({ size: "lg" })} />

          <div className={menuSep} />
          <div className={menuLabel}>Format</div>
          <MenuItem label="24-Hour" active={settings.format === 24} onClick={() => update({ format: 24 })} />
          <MenuItem label="12-Hour" active={settings.format === 12} onClick={() => update({ format: 12 })} />

          <div className={menuSep} />
          <div className={menuLabel}>Glass Background</div>
          <MenuItem label="Off" active={settings.glass === "off"} onClick={() => update({ glass: "off" })} />
          <MenuItem label="Light" active={settings.glass === "light"} onClick={() => update({ glass: "light" })} />
          <MenuItem label="Heavy" active={settings.glass === "heavy"} onClick={() => update({ glass: "heavy" })} />

          <div className={menuSep} />
          <MenuItem
            label="Show Date"
            active={settings.showDate}
            onClick={() => update({ showDate: !settings.showDate })}
          />

          <div className={menuSep} />
          <MenuItem
            label="Reset Position"
            onClick={() => setPos(DEFAULT_POS)}
          />
        </div>
      )}
    </div>
  );
};

// Übersicht invokes the exported render as a plain function (not a React
// component), so hooks must run inside a component — render only returns it.
export const render = () => <LiquidClock />;