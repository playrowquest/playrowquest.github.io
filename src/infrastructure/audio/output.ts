/** The one audio connection of the page, shared by nature sounds and the coach. */
export class AudioOutput {
  private ctx: AudioContext | null = null
  /** Browsers only allow sound after a press, so this is called from one. Safe to call often. */
  unlock(): AudioContext | null {
    if (!this.ctx) try { this.ctx = new AudioContext() } catch { return null }
    // iPadOS also uses 'interrupted', after a call or when the app was in the background.
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined)
    return this.ctx
  }
  context() { return this.ctx }
}
