import type { Step } from './engine/index.ts';

/** Reproductor sobre un `Step[]`: solo conoce un índice, una velocidad y un temporizador. */
export class Player {
  steps: readonly Step[] = [];
  index = 0;
  playing = false;
  speed = 1;
  private timer: number | undefined;

  constructor(private readonly onChange: (animate: boolean) => void) {}

  get last(): number {
    return Math.max(0, this.steps.length - 1);
  }

  load(steps: readonly Step[]): void {
    this.stopTimer();
    this.playing = false;
    this.steps = steps;
    this.index = 0;
  }

  goto(i: number): void {
    this.pause(false);
    this.index = Math.min(this.last, Math.max(0, i));
    this.onChange(false);
  }

  next(): void {
    this.pause(false);
    if (this.index < this.last) {
      this.index++;
      this.onChange(true);
    }
  }

  prev(): void {
    this.goto(this.index - 1);
  }

  restart(): void {
    this.goto(0);
  }

  play(): void {
    if (this.steps.length === 0) return;
    if (this.index >= this.last) {
      this.index = 0;
      this.onChange(false);
    }
    this.playing = true;
    this.onChange(false);
    this.schedule();
  }

  pause(notify = true): void {
    this.stopTimer();
    if (this.playing) {
      this.playing = false;
      if (notify) this.onChange(false);
    }
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    if (this.playing) {
      this.stopTimer();
      this.schedule();
    }
  }

  destroy(): void {
    this.stopTimer();
    this.playing = false;
  }

  private delay(): number {
    const len = this.steps[this.index]?.text.length ?? 0;
    return (1300 + len * 20) / this.speed;
  }

  private schedule(): void {
    this.stopTimer();
    this.timer = window.setTimeout(() => {
      if (this.index < this.last) {
        this.index++;
        this.onChange(true);
        this.schedule();
      } else {
        this.playing = false;
        this.onChange(false);
      }
    }, this.delay());
  }

  private stopTimer(): void {
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
  }
}
