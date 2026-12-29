export class GentleMusic {
  private context?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  private activeVolume = 0;
  private notes: OscillatorNode[] = [];
  private step = 0;

  set(active: boolean, volume: number): void {
    const target = active ? volume : 0;
    if (target === this.activeVolume) return;
    this.stop();
    if (target <= 0) return;
    this.context ??= new AudioContext();
    void this.context.resume();
    this.activeVolume = target;
    const playNote = () => {
      const context = this.context!;
      const frequency = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 392, 349.23][this.step++ % 8];
      const note = context.createOscillator();
      const gain = context.createGain();
      note.type = 'sine';
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(target * 0.15, context.currentTime + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 1.5);
      note.connect(gain);
      gain.connect(context.destination);
      this.notes.push(note);
      note.start();
      note.stop(context.currentTime + 1.6);
      note.onended = () => {
        this.notes = this.notes.filter((item) => item !== note);
        note.disconnect();
        gain.disconnect();
      };
    };
    playNote();
    this.timer = setInterval(playNote, 1700);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.activeVolume = 0;
    this.notes.forEach((note) => {
      try {
        note.stop();
      } catch {
        /* Already stopped. */
      }
    });
    this.notes = [];
  }
}
