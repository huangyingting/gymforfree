let audioCtx: AudioContext | null = null;

export function primeAudioContext(): void {
  if (typeof window === 'undefined') return;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!audioCtx && Ctor) {
      audioCtx = new Ctor();
    }
  } catch {
    // Ignore audio context failures
  }
}

export function playRestChime(): void {
  try {
    if (!audioCtx) primeAudioContext();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 740;
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
  } catch {
    // Ignore audio playback errors
  }
}

export function speakCue(enabled: boolean, text: string | number): void {
  if (!enabled || typeof window === 'undefined' || !window.speechSynthesis) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = 'en-US';
    utterance.rate = 1.15;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore synthesis errors
  }
}
