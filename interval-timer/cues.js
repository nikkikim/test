// 소리, 음성, 진동 안내. 켜고 끄는 설정(options)은 호출할 때마다 읽는다.

export function createCues(options) {
  let ctx = null;
  let speechTimer = 0;
  let koreanVoice = null;

  const synth = window.speechSynthesis;
  const pickVoice = () => { koreanVoice = synth?.getVoices().find((v) => v.lang.replace('_', '-').startsWith('ko')) ?? null; };
  pickVoice();
  synth?.addEventListener?.('voiceschanged', pickVoice);

  function tone(freq, length, delay = 0, volume = 0.5) {
    if (!options.sound || ctx?.state !== 'running') return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.setValueAtTime(volume, t + length - 0.05);
    gain.gain.linearRampToValueAtTime(0, t + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + length);
  }

  function speak(text, delay = 450) {
    clearTimeout(speechTimer);
    if (!synth || !options.voice) return;
    const say = () => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      if (koreanVoice) u.voice = koreanVoice;
      synth.cancel();
      synth.speak(u);
    };
    // 첫 안내는 버튼을 누른 순간 바로 말해야 iOS가 음성을 허용한다
    if (delay) speechTimer = setTimeout(say, delay);
    else say();
  }

  const vibrate = (pattern) => { if (options.vibrate) navigator.vibrate?.(pattern); };

  return {
    // 브라우저는 사용자가 누른 직후에만 소리를 켤 수 있다
    unlock() {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      ctx ??= new AC();
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    },

    step(step, next, sets) {
      const upcoming = next ? ` 다음은 ${next.name}.` : '';
      if (step.kind === 'prep') {
        speak(`준비. 첫 동작은 ${next.name}.`, 0);
      } else if (step.kind === 'work') {
        tone(1175, 0.4);
        vibrate(400);
        speak(`${step.name} ${step.seconds}초`);
      } else {
        tone(587, 0.4);
        vibrate([150, 100, 150]);
        const lead = step.kind === 'setrest' ? `${sets}세트 중 ${step.set}세트 끝. ` : '';
        speak(`${lead}휴식 ${step.seconds}초.${upcoming}`);
      }
    },

    countdown() {
      tone(880, 0.12);
      vibrate(60);
    },

    finish() {
      tone(784, 0.18);
      tone(988, 0.18, 0.2);
      tone(1319, 0.5, 0.4);
      vibrate([200, 100, 200, 100, 500]);
      speak('끝. 수고했어요.', 1000);
    },

    hush() {
      clearTimeout(speechTimer);
      synth?.cancel();
    },
  };
}
