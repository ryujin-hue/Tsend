"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const BOARD_SIZE = 12;

export function ZipSnakeArcade({ active }: { active: boolean }) {
  type Point = { x: number; y: number };
  const [snake, setSnake] = useState<Point[]>([
    { x: 4, y: 6 },
    { x: 3, y: 6 },
    { x: 2, y: 6 },
  ]);
  const [food, setFood] = useState<Point>({ x: 8, y: 6 });
  const [score, setScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const snakeRef = useRef(snake);
  const foodRef = useRef(food);
  const directionRef = useRef<Point>({ x: 1, y: 0 });

  const turn = (x: number, y: number) => {
    const current = directionRef.current;
    if (x === -current.x && y === -current.y) return;
    directionRef.current = { x, y };
  };

  const reset = () => {
    const start = [
      { x: 4, y: 6 },
      { x: 3, y: 6 },
      { x: 2, y: 6 },
    ];
    snakeRef.current = start;
    foodRef.current = { x: 8, y: 6 };
    directionRef.current = { x: 1, y: 0 };
    setSnake(start);
    setFood({ x: 8, y: 6 });
    setScore(0);
    setOver(false);
    setPaused(false);
  };

  useEffect(() => {
    if (!active || paused || over) return;
    const timer = window.setInterval(() => {
      const current = snakeRef.current;
      const direction = directionRef.current;
      const head = {
        x: current[0].x + direction.x,
        y: current[0].y + direction.y,
      };
      const eating = head.x === foodRef.current.x && head.y === foodRef.current.y;
      const body = eating ? current : current.slice(0, -1);
      if (
        head.x < 0 ||
        head.y < 0 ||
        head.x >= BOARD_SIZE ||
        head.y >= BOARD_SIZE ||
        body.some((part) => part.x === head.x && part.y === head.y)
      ) {
        setOver(true);
        return;
      }
      const next = [head, ...current].slice(
        0,
        eating ? current.length + 1 : current.length
      );
      snakeRef.current = next;
      setSnake(next);
      if (eating) {
        setScore((value) => value + 10);
        let nextFood: Point;
        do {
          nextFood = {
            x: Math.floor(Math.random() * BOARD_SIZE),
            y: Math.floor(Math.random() * BOARD_SIZE),
          };
        } while (
          next.some((part) => part.x === nextFood.x && part.y === nextFood.y)
        );
        foodRef.current = nextFood;
        setFood(nextFood);
      }
    }, 170);
    return () => window.clearInterval(timer);
  }, [active, paused, over]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const map: Record<string, Point> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
    };
    const next = map[event.key];
    if (next) {
      event.preventDefault();
      turn(next.x, next.y);
    }
  };

  return (
    <section
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="rounded-xl border border-border bg-[#0b1016] text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Gamepad2 className="h-4 w-4 text-emerald-400" />
          <p className="text-xs font-semibold">Snake Arcade</p>
        </div>
        <Badge className="border border-emerald-500/30 bg-emerald-500/15 font-mono text-[10.5px] text-emerald-300 tabular-nums">
          SCORE {score}
        </Badge>
      </div>
      <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:items-start sm:justify-center sm:gap-6">
        <div className="grid aspect-square w-full max-w-[240px] grid-cols-12 gap-[2px] rounded-lg border border-white/10 bg-[#121923] p-1.5">
          {Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => {
            const x = index % BOARD_SIZE;
            const y = Math.floor(index / BOARD_SIZE);
            const isSnake = snake.some((part) => part.x === x && part.y === y);
            const isHead = snake[0]?.x === x && snake[0]?.y === y;
            const isFood = food.x === x && food.y === y;
            return (
              <div
                key={index}
                className={
                  isHead
                    ? "rounded-[2px] bg-emerald-300"
                    : isSnake
                    ? "rounded-[2px] bg-emerald-500"
                    : isFood
                    ? "rounded-full bg-rose-400"
                    : "rounded-[2px] bg-white/[0.04]"
                }
              />
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-3">
          {(over || paused) && (
            <p className="text-xs text-slate-300">
              {over ? "Game over — tekan Main semula." : "Permainan dijeda."}
            </p>
          )}
          <div className="grid grid-cols-3 gap-1.5">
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
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="min-h-[38px] bg-white/15 text-white hover:bg-white/25"
              onClick={() => setPaused((value) => !value)}
              disabled={over}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? "Sambung" : "Jeda"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="min-h-[38px] border-white/15 bg-transparent text-white hover:bg-white/10"
              onClick={reset}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Main semula
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
