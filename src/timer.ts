export class Timer {
  private elapsed = 0;
  private start?: number;

  constructor(private readonly now = () => performance.now()) {}

  toggle() {
    if (this.start === undefined) {
      this.start = this.now();
    } else {
      this.elapsed += this.now() - this.start;
      this.start = undefined;
    }
  }

  reset() {
    this.start = undefined;
    this.elapsed = 0;
  }

  get running() {
    return this.start !== undefined;
  }

  get display() {
    const seconds = Math.floor((this.elapsed + (this.start === undefined ? 0 : this.now() - this.start)) / 1000);
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
  }
}
