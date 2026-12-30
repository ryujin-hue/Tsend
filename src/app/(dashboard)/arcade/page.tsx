"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gamepad2, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SIZE = 12;
type Point = { x: number; y: number };

function SnakeGame() {
  const [logoFailed, setLogoFailed] = useState(false);
  const initialSnake = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }];
  const [snake, setSnake] = useState<Point[]>(initialSnake);
  const [food, setFood] = useState<Point>({ x: 8, y: 6 });
  const [score, setScore] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [over, setOver] = useState(false);
  const direction = useRef<Point>({ x: 1, y: 0 });

  const turn = useCallback((x: number, y: number) => {
    const current = direction.current;
    if (x === -current.x && y === -current.y) return;
    direction.current = { x, y };
    setPlaying(true);
  }, []);

  const reset = () => {
    setSnake(initialSnake);
    setFood({ x: 8, y: 6 });
    setScore(0);
    setOver(false);
    setPlaying(false);
    direction.current = { x: 1, y: 0 };
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const map: Record<string, Point> = {
      ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
    };
    const next = map[event.key];
    if (next) { event.preventDefault(); turn(next.x, next.y); }
  };

  useEffect(() => {
    if (!playing || over) return;
    const timer = window.setInterval(() => {
      setSnake((current) => {
        const head = { x: current[0].x + direction.current.x, y: current[0].y + direction.current.y };
        const eating = head.x === food.x && head.y === food.y;
        const body = eating ? current : current.slice(0, -1);
        if (
          head.x < 0 || head.y < 0 || head.x >= SIZE || head.y >= SIZE ||
          body.some((part) => part.x === head.x && part.y === head.y)
        ) {
          setOver(true);
          setPlaying(false);
          return current;
        }
        const next = [head, ...current].slice(0, eating ? current.length + 1 : current.length);
        if (eating) {
          setScore((value) => value + 10);
          let nextFood: Point;
          do {
            nextFood = { x: Math.floor(Math.random() * SIZE), y: Math.floor(Math.random() * SIZE) };
          } while (next.some((part) => part.x === nextFood.x && part.y === nextFood.y));
          setFood(nextFood);
        }
        return next;
      });
    }, 170);
    return () => window.clearInterval(timer);
  }, [playing, over, food]);

  return (
    <section
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="rounded-xl border border-border bg-[#0b1016] p-5 text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          {logoFailed ? (
            <Gamepad2 className="h-5 w-5 text-emerald-400" />
          ) : (
            <img
              src="/brand/tsend-logo-dark.svg"
              alt="Tsend"
              loading="lazy"
              decoding="async"
              className="h-5 w-auto object-contain"
              onError={() => setLogoFailed(true)}
            />
          )}
          <div>
            <h2 className="text-sm font-semibold text-white">Snake</h2>
            <p className="text-[11px] text-slate-400">Keyboard atau butang sentuh</p>
          </div>
        </div>
        <Badge className="border border-emerald-500/30 bg-emerald-500/15 font-mono text-emerald-300 tabular-nums">
          SCORE {score}
        </Badge>
      </div>

      <div className="mx-auto mt-4 grid aspect-square max-w-[300px] grid-cols-12 gap-[3px] rounded-lg border border-white/10 bg-[#121923] p-2">
        {Array.from({ length: SIZE * SIZE }, (_, index) => {
          const x = index % SIZE;
          const y = Math.floor(index / SIZE);
          const head = snake[0]?.x === x && snake[0]?.y === y;
          const body = snake.some((part) => part.x === x && part.y === y);
          const isFood = food.x === x && food.y === y;
          return (
            <div
              key={index}
              className={
                head
                  ? "rounded-[2px] bg-emerald-300"
                  : body
                  ? "rounded-[2px] bg-emerald-500"
                  : isFood
                  ? "rounded-full bg-rose-400"
                  : "rounded-[2px] bg-white/[0.04]"
              }
            />
          );
        })}
      </div>

      <p className="mt-3 text-center text-xs text-slate-400">
        {over ? "Game over. Tekan Main semula." : playing ? "Permainan sedang berjalan" : "Tekan arah untuk mula bermain."}
      </p>

      <div className="mx-auto mt-3 grid max-w-[160px] grid-cols-3 gap-1.5">
        <span />
        <button
          type="button"
          aria-label="Atas"
          onClick={() => turn(0, -1)}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
        <span />
        <button
          type="button"
          aria-label="Kiri"
          onClick={() => turn(-1, 0)}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Bawah"
          onClick={() => turn(0, 1)}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Kanan"
          onClick={() => turn(1, 0)}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:bg-white/20"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex justify-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          className="min-h-[40px] bg-white/15 text-white hover:bg-white/25"
          onClick={() => setPlaying((value) => !value)}
          disabled={over}
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? "Jeda" : "Mula / Sambung"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="min-h-[40px] border-white/15 bg-transparent text-white hover:bg-white/10"
          onClick={reset}
        >
          <RotateCcw className="h-3.5 w-3.5" /> Main semula
        </Button>
      </div>
    </section>
  );
}

function createBoard() {
  const board = Array(16).fill(0);
  board[Math.floor(Math.random() * 16)] = 2;
  let index = Math.floor(Math.random() * 16);
  while (board[index] !== 0) index = Math.floor(Math.random() * 16);
  board[index] = Math.random() > 0.8 ? 4 : 2;
  return board;
}

function moveBoard(board: number[], direction: "left" | "right" | "up" | "down") {
  const next = [...board];
  let gained = 0;
  for (let line = 0; line < 4; line++) {
    const indices = Array.from({ length: 4 }, (_, i) =>
      direction === "left" ? line * 4 + i :
      direction === "right" ? line * 4 + (3 - i) :
      direction === "up" ? i * 4 + line : (3 - i) * 4 + line
    );
    const values = indices.map((index) => board[index]).filter(Boolean);
    const merged: number[] = [];
    for (let i = 0; i < values.length; i++) {
      if (values[i] === values[i + 1]) {
        merged.push(values[i] * 2); gained += values[i] * 2; i++;
      } else merged.push(values[i]);
    }
    while (merged.length < 4) merged.push(0);
    indices.forEach((index, i) => { next[index] = merged[i]; });
  }
  return { board: next, gained };
}

function tileStyle(value: number) {
  if (!value) return "bg-muted/60 text-transparent border-border/40";
  if (value <= 4) return "bg-card text-foreground border-border";
  if (value <= 16) return "bg-accent text-accent-foreground border-primary/30";
  if (value <= 64) return "bg-primary/20 text-primary border-primary/40";
  if (value <= 256) return "bg-primary text-primary-foreground border-primary";
  return "bg-emerald-500 text-white border-emerald-500";
}

function Game2048() {
  const [board, setBoard] = useState<number[]>(() => Array(16).fill(0));
  const [score, setScore] = useState(0);
  const [won, setWon] = useState(false);
  const [over, setOver] = useState(false);

  useEffect(() => {
    setBoard(createBoard());
  }, []);

  const move = useCallback((direction: "left" | "right" | "up" | "down") => {
    setBoard((current) => {
      const result = moveBoard(current, direction);
      if (result.board.every((value, index) => value === current[index])) return current;
      const next = [...result.board];
      const empty = next.map((value, index) => value === 0 ? index : -1).filter((index) => index >= 0);
      if (empty.length) next[empty[Math.floor(Math.random() * empty.length)]] = Math.random() > 0.9 ? 4 : 2;
      if (next.some((value) => value >= 2048)) setWon(true);
      const canMove = next.some((value) => value === 0) || next.some((value, index) =>
        (index % 4 < 3 && value === next[index + 1]) || (index < 12 && value === next[index + 4])
      );
      setOver(!canMove);
      setScore((value) => value + result.gained);
      return next;
    });
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const map: Record<string, "left" | "right" | "up" | "down"> = {
      ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    };
    if (map[event.key]) { event.preventDefault(); move(map[event.key]); }
  };

  const reset = () => { setBoard(createBoard()); setScore(0); setWon(false); setOver(false); };
  const controls = [
    ["left", "Kiri", ArrowLeft], ["up", "Atas", ArrowUp],
    ["down", "Bawah", ArrowDown], ["right", "Kanan", ArrowRight],
  ] as const;

  return (
    <section
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="surface-card p-5 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">2048</h2>
          <p className="text-[11px] text-muted-foreground">Gabungkan nombor sehingga 2048</p>
        </div>
        <Badge variant="secondary" className="font-mono tabular-nums">
          SCORE {score}
        </Badge>
      </div>

      <div className="mx-auto mt-4 grid aspect-square max-w-[300px] grid-cols-4 gap-2 rounded-lg border border-border bg-muted/45 p-2">
        {board.map((value, index) => (
          <div
            key={index}
            className={cn(
              "flex items-center justify-center rounded-md border font-mono text-lg font-bold tabular-nums transition-colors",
              tileStyle(value)
            )}
          >
            {value || ""}
          </div>
        ))}
      </div>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        {won
          ? "2048 dicapai! Anda boleh terus bermain."
          : over
          ? "Tiada pergerakan lagi. Mulakan semula."
          : "Gunakan anak panah atau butang di bawah."}
      </p>

      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {controls.map(([direction, label, Icon]) => (
          <Button
            key={direction}
            size="sm"
            variant="outline"
            onClick={() => move(direction)}
            aria-label={label}
            className="min-h-[42px]"
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Button>
        ))}
        <Button size="sm" onClick={reset} className="min-h-[42px]">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </Button>
      </div>
    </section>
  );
}

export default function ArcadePage() {
  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-3 border-b border-border pb-5">
        <div>
          <span className="studio-eyebrow">Utiliti</span>
          <h1 className="mt-1.5">Arcade Center</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Mini games ringan untuk dimainkan semasa Tsend tidak digunakan.
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-primary">
          <Gamepad2 className="h-5 w-5" />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <SnakeGame />
        <Game2048 />
      </div>

      <p className="text-xs text-muted-foreground">
        Skor disimpan sepanjang sesi halaman ini sahaja. Permainan tidak mengubah queue atau penghantaran Telegram.
      </p>
    </div>
  );
}
