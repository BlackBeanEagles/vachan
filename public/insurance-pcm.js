// Prisma accepts 512-sample frames of 16 kHz mono PCM.
class PrismaPcm extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new ArrayBuffer(1024);
    this.samples = new DataView(this.frame);
    this.index = 0;
    this.phase = 0;
    this.sum = 0;
    this.count = 0;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const value of input) {
      this.sum += value;
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const sample = Math.max(-1, Math.min(1, this.sum / this.count));
      this.samples.setInt16(this.index++ * 2, sample * (sample < 0 ? 32768 : 32767), true);
      this.sum = 0;
      this.count = 0;
      if (this.index === 512) {
        this.port.postMessage(this.frame, [this.frame]);
        this.frame = new ArrayBuffer(1024);
        this.samples = new DataView(this.frame);
        this.index = 0;
      }
    }
    return true;
  }
}

registerProcessor("prisma-pcm", PrismaPcm);
