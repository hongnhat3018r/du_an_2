import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type Phase = 'idle' | 'playing' | 'finished';

type Cell = { mine: boolean; r: boolean; f: boolean; n: number };
type Board = Cell[][];

export function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [width, setWidth] = useState<number>(8);
  const [height, setHeight] = useState<number>(8);
  const [mines, setMines] = useState<number>(10);
  const [best, setBest] = useState<number>(Number(localStorage.getItem('msBest') || '0'));
  const [last, setLast] = useState<number>(Number(localStorage.getItem('msLast') || '0'));
  const [lastWin, setLastWin] = useState<boolean>(localStorage.getItem('msLastWin') === 'true');
  const [history, setHistory] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem('msHistory') || '[]'); } catch { return []; }
  });
  const [isConnected, setIsConnected] = useState(false);

  const [board, setBoard] = useState<Board>([]);
  const startTs = useRef<number | null>(null);
  const minesPlaced = useRef<boolean>(false);

  useEffect(() => {
    const t = setTimeout(() => setIsConnected(false), 100);
    return () => clearTimeout(t);
  }, []);

  const persist = (lastVal: number, bestVal: number, historyVals: number[], win: boolean) => {
    localStorage.setItem('msLast', String(lastVal));
    localStorage.setItem('msBest', String(bestVal));
    localStorage.setItem('msLastWin', String(win));
    localStorage.setItem('msHistory', JSON.stringify(historyVals));
  };

  const startOnChain = async (w: number, h: number, m: number) => {
    // TODO: call IActions.start_game(width=w, height=h, mines=m)
  };
  const endOnChain = async (timeSecs: number, win: boolean) => {
    // TODO: call IActions.submit_result(time_secs=timeSecs, win=win)
  };

  const empty = (w: number, h: number): Board => Array.from({ length: h }, () => Array.from({ length: w }, () => ({ mine: false, r: false, f: false, n: 0 })));

  const neighbors = (w: number, h: number, x: number, y: number): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < w && ny >= 0 && ny < h) out.push([nx, ny]);
    }
    return out;
  };

  const placeMines = (w: number, h: number, m: number, sx: number, sy: number): Board => {
    const b = empty(w, h);
    let placed = 0;
    while (placed < m) {
      const rx = Math.floor(Math.random() * w);
      const ry = Math.floor(Math.random() * h);
      if ((rx === sx && ry === sy) || b[ry][rx].mine) continue;
      b[ry][rx].mine = true; placed++;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (b[y][x].mine) continue;
      b[y][x].n = neighbors(w, h, x, y).reduce((acc, [nx, ny]) => acc + (b[ny][nx].mine ? 1 : 0), 0);
    }
    return b;
  };

  const floodReveal = (b: Board, w: number, h: number, x: number, y: number) => {
    const stack: Array<[number, number]> = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      const c = b[cy][cx];
      if (c.r || c.f) continue;
      c.r = true;
      if (!c.mine && c.n === 0) {
        neighbors(w, h, cx, cy).forEach(([nx, ny]) => { if (!b[ny][nx].r) stack.push([nx, ny]); });
      }
    }
  };

  const start = useCallback(async () => {
    const w = Math.max(6, Math.min(24, width));
    const h = Math.max(6, Math.min(24, height));
    const maxM = w * h - 1; const m = Math.max(1, Math.min(mines, maxM));
    await startOnChain(w, h, m);
    minesPlaced.current = false;
    setBoard(empty(w, h));
    startTs.current = performance.now();
    setPhase('playing');
  }, [width, height, mines]);

  const gameOver = useCallback(async (win: boolean) => {
    const secs = startTs.current ? Math.max(0, Math.round((performance.now() - startTs.current) / 1000)) : 0;
    await endOnChain(secs, win);
    setPhase('finished');
    const newLast = secs;
    const newBest = win && (best === 0 || secs < best) ? secs : best;
    const newHistory = [...history, newLast].slice(-10);
    setLast(newLast);
    setBest(newBest);
    setLastWin(win);
    setHistory(newHistory);
    persist(newLast, newBest, newHistory, win);
  }, [best, history]);

  const reset = useCallback(() => {
    setPhase('idle');
    setBoard([]);
    startTs.current = null;
    minesPlaced.current = false;
  }, []);

  const color = useMemo(() => {
    if (phase === 'playing') return '#16a34a';
    if (phase === 'finished') return '#0ea5e9';
    return '#334155';
  }, [phase]);

  const cellColor = (c: Cell) => c.r ? (c.mine ? '#ef4444' : '#0f172a') : '#1f2937';

  return (
    <div className="container">
      <h1>Minesweeper (Dojo)</h1>
      <p className="sub">Reveal all safe cells without detonating a mine. Your best time (lower is better) is saved on-chain (when connected).
      </p>

      {!isConnected && (
        <div className="status offline">
          <span>🔴 Offline Mode - Scores saved locally</span>
        </div>
      )}

      <div className="panel" style={{ background: color }}>
        {phase === 'idle' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Choose width/height/mines, then Start. Left click to reveal, right click to flag.</div>
            <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
              <label>W <input type="number" min={6} max={24} value={width} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWidth(Number(e.target.value))} style={{ width: 80, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
              <label>H <input type="number" min={6} max={24} value={height} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setHeight(Number(e.target.value))} style={{ width: 80, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
              <label>M <input type="number" min={1} max={Math.max(1, width*height-1)} value={mines} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMines(Number(e.target.value))} style={{ width: 80, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
            </div>
          </div>
        )}
        {phase === 'playing' && (
          <div className="result" style={{ textAlign: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Timer: <strong>{startTs.current ? Math.floor((performance.now() - startTs.current)/1000) : 0}s</strong></div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${width}, 32px)`, gap: 4, justifyContent: 'center' }}>
              {board.flatMap((row, y) => row.map((cell, x) => (
                <div
                  key={`${x}-${y}`}
                  onContextMenu={(e) => { e.preventDefault(); setBoard((prev: Board) => { const copy = prev.map(r => r.map(c => ({...c}))); const c = copy[y][x]; if (!c.r) c.f = !c.f; return copy; }); }}
                  onClick={() => {
                    setBoard((prev: Board) => {
                      let b = prev.map(r => r.map(c => ({ ...c })));
                      // place mines lazily on first click
                      if (!minesPlaced.current) {
                        b = placeMines(width, height, Math.max(1, Math.min(mines, width*height-1)), x, y);
                        minesPlaced.current = true;
                      }
                      const c = b[y][x];
                      if (c.f || c.r) return b;
                      if (c.mine) {
                        c.r = true;
                        gameOver(false);
                        return b;
                      }
                      floodReveal(b, width, height, x, y);
                      const remaining = b.flat().filter(c0 => !c0.mine && !c0.r).length;
                      if (remaining === 0) { gameOver(true); }
                      return b;
                    });
                  }}
                  style={{ width: 32, height: 32, background: cellColor(cell), borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#e5e7eb', fontWeight: 700, userSelect: 'none', cursor: 'pointer', border: '1px solid #334155' }}
                >
                  {cell.r ? (cell.mine ? '💣' : (cell.n || '')) : (cell.f ? '🚩' : '')}
                </div>
              )))}
            </div>
          </div>
        )}
        {phase === 'finished' && (
          <div className="result">
            <div>Last Time: <strong>{last}s</strong> · Best Time: <strong>{best || '-'}s</strong> · Result: <strong>{lastWin ? 'Win' : 'Lose'}</strong></div>
          </div>
        )}
      </div>

      <div className="actions">
        <button onClick={start} disabled={phase === 'playing'}>Start</button>
        <button onClick={() => gameOver(false)} disabled={phase !== 'playing'}>Give Up</button>
        <button onClick={reset}>Reset</button>
      </div>

      {history.length > 0 && (
        <div className="history">
          <h3>Recent Times</h3>
          <div className="history-list">
            {history.slice().reverse().map((t: number, i: number) => (
              <span key={i} className="time-badge">{t}s</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
