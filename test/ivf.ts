// Small development-only WebCodecs export. IVF keeps the recorded GPU frames in presentation order.
export class Recorder {
  encoder: VideoEncoder
  parts: BlobPart[] = []
  error: string | null = null
  private buffer: CanvasRenderingContext2D
  constructor(
    public width: number,
    public height: number,
    public fps: number
  ) {
    const staging = document.createElement('canvas')
    staging.width = width
    staging.height = height
    this.buffer = staging.getContext('2d', { alpha: false, willReadFrequently: true })!
    this.encoder = new VideoEncoder({
      output: chunk => {
        const buf = new ArrayBuffer(chunk.byteLength + 12)
        const packet = new DataView(buf)
        packet.setUint32(0, chunk.byteLength, true)
        packet.setBigUint64(4, BigInt(Math.round((chunk.timestamp * fps) / 1000000)), true)
        chunk.copyTo(new Uint8Array(buf, 12))
        this.parts.push(buf)
      },
      error: err => (this.error = err.message),
    })
    this.encoder.configure({
      codec: 'vp8',
      width,
      height,
      framerate: fps,
      bitrate: 15_000_000,
      latencyMode: 'quality',
      hardwareAcceleration: 'no-preference',
    })
  }
  async capture(canvas: HTMLCanvasElement, n: number) {
    if (this.error) throw new Error(this.error)
    this.buffer.drawImage(canvas, 0, 0, this.width, this.height)
    const pixels = this.buffer.getImageData(0, 0, this.width, this.height).data
    const frame = new VideoFrame(pixels, {
      format: 'RGBA',
      codedWidth: this.width,
      codedHeight: this.height,
      timestamp: Math.round((n / this.fps) * 1_000_000),
      duration: Math.round(1_000_000 / this.fps),
    })
    this.encoder.encode(frame, { keyFrame: n % (this.fps * 2) === 0 })
    frame.close()
    if (this.encoder.encodeQueueSize > 12) await this.encoder.flush()
  }
  async finish() {
    await this.encoder.flush()
    this.encoder.close()
    if (this.error) throw new Error(this.error)
    const buf = new ArrayBuffer(32),
      v = new DataView(buf)
    v.setUint32(0, 0x444b4946, false)
    v.setUint16(6, 32, true)
    v.setUint32(8, 0x56503830, false)
    v.setUint16(12, this.width, true)
    v.setUint16(14, this.height, true)
    v.setUint32(16, this.fps, true)
    v.setUint32(20, 1, true)
    v.setUint32(24, this.parts.length, true)
    return new Blob([buf, ...this.parts], { type: 'video/x-ivf' })
  }
}
