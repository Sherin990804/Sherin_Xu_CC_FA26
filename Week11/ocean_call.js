const OceanCall = (() => {
  const pitchScale = ['C2', 'D2', 'E2', 'G2', 'A2', 'C3', 'D3', 'E3', 'G3', 'A3'];
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let waveform, output, synth;
  let bubbles = [], ripples = [], phrases = [];
  let energy = 0;

  function setup(getSpout) {
    const form = document.getElementById('ocean-call');
    const message = document.getElementById('call-message');
    const mute = document.getElementById('call-mute');
    let previous = '';

    if (window.Tone) {
      waveform = new Tone.Waveform(256);
      output = new Tone.Gain(0.65).toDestination();
      output.connect(waveform);
      const echo = new Tone.FeedbackDelay(0.28, 0.23).connect(output);
      echo.wet.value = 0.27;
      synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.16, decay: 0.22, sustain: 0.48, release: 1.3 }
      }).connect(echo);
      synth.maxPolyphony = 12;
      synth.volume.value = -13;
    } else {
      mute.disabled = true;
    }

    async function addLetters(event) {
      if (event.isComposing || message.value === previous) return;
      const added = event.inputType?.startsWith('delete')
        ? ''
        : event.data ?? message.value.slice(previous.length);
      previous = message.value;
      if (!added) return;
      const chars = split(added);
      const spout = getSpout();
      const start = millis() / 1000;
      for (const char of chars) {
        if (!char.trim()) continue;
        ripples.push({ ...spout, start });
        for (let i = 0; i < 4; i++) {
          bubbles.push({
            ...spout, start, char: i === 0 ? char : '', size: i === 0 ? 25 : random(5, 12),
            drift: random(-22, 26), phase: random(TWO_PI), speed: random(29, 59)
          });
        }
      }
      bubbles = bubbles.slice(-200);
      ripples = ripples.slice(-64);
      if (await unlock()) {
        const time = Tone.now();
        chars.forEach((char, i) => play(pitchFor(char), char, time + i * 0.08));
      }
    }

    message.addEventListener('input', addLetters);
    message.addEventListener('compositionend', addLetters);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const text = message.value.trim();
      if (!text) return;
      const chars = split(text);
      const spout = getSpout();
      message.value = previous = '';

      // One visual clock keeps every glyph in order. The notes still play in sequence.
      let rest = 0;
      const score = chars.map(char => {
        const pitch = pitchFor(char);
        const offset = rest;
        rest += !char.trim() ? 0.28 : pitch ? 0.20 : 0.42;
        return { pitch, char, offset };
      });
      phrases = [...phrases, {
        chars, ...spout, start: millis() / 1000 + 0.08, duration: max(5.6, rest + 0.7)
      }].slice(-3);
      if (await unlock()) {
        const notesAt = Tone.now() + 0.08;
        for (const { pitch, char, offset } of score) play(pitch, char, notesAt + offset);
      }
    });

    mute.addEventListener('click', () => {
      const muted = mute.getAttribute('aria-pressed') !== 'true';
      output.gain.rampTo(muted ? 0 : 0.65, 0.08);
      mute.setAttribute('aria-pressed', String(muted));
      mute.textContent = muted ? 'Unmute' : 'Mute';
    });
  }

  function split(value) {
    return Array.from(segmenter.segment(value), part => part.segment);
  }

  function pitchFor(char) {
    if (!/[\p{L}\p{N}\p{S}]/u.test(char)) return null;
    const code = char.toUpperCase().codePointAt(0);
    return pitchScale[(code >= 65 && code <= 90 ? code - 65 : code) % pitchScale.length];
  }

  function play(pitch, char, time) {
    if (pitch) synth.triggerAttackRelease(pitch, /[aeiou]/i.test(char) ? 0.40 : 0.24, time);
  }

  async function unlock() {
    if (!synth) return false;
    try { await Tone.start(); return true; }
    catch { return false; }
  }

  function update() {
    if (!waveform) return;
    const samples = waveform.getValue();
    const rms = sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length);
    energy = lerp(energy, min(rms * 7, 1), 0.12);
  }

  function draw(destination, currentY) {
    const time = millis() / 1000;
    push();
    textFont('sans-serif');
    textAlign(CENTER, CENTER);
    ripples = ripples.filter(ripple => time - ripple.start < 1.4);
    for (const ripple of ripples) {
      const progress = (time - ripple.start) / 1.4;
      noFill();
      stroke(160, 223, 248, 95 * (1 - progress));
      ellipse(ripple.x, ripple.y, 18 + 120 * progress, 4 + 20 * progress);
    }

    bubbles = bubbles.filter(bubble => time - bubble.start < 2.6);
    for (const bubble of bubbles) {
      const age = time - bubble.start;
      const x = bubble.x + bubble.drift * age + sin(time * 2 + bubble.phase) * 6;
      const y = bubble.y - bubble.speed * age;
      const alpha = 225 * (1 - age / 2.6);
      noFill();
      stroke(151, 218, 239, alpha);
      circle(x, y, bubble.size + 4 * age);
      noStroke();
      fill(225, 245, 250, alpha);
      textSize(14);
      text(bubble.char, x, y);
    }

    phrases = phrases.filter(phrase => time - phrase.start < phrase.duration);
    for (const phrase of phrases) drawPhrase(phrase, time, destination, currentY);
    pop();
  }

  function drawPhrase(phrase, time, destination, currentY) {
    const age = time - phrase.start;
    if (age < 0) return;
    const size = constrain((destination - phrase.x) * 0.075, 12, 19);
    textSize(size);
    if (!phrase.lines) {
      const limit = (destination - phrase.x) * 0.76;
      let line = { glyphs: [], width: 0 };
      phrase.lines = [line];
      for (const char of phrase.chars) {
        const advance = textWidth(char) + size * 0.11;
        if (char.trim()) {
          if (line.glyphs.length && line.width + advance > limit) {
            line = { glyphs: [], width: 0 };
            phrase.lines.push(line);
          }
          line.glyphs.push({ char, offset: line.width + advance / 2 });
        }
        if (line.glyphs.length) line.width += advance;
      }
      phrase.span = Math.max(...phrase.lines.map(line => line.width));
    }

    const progress = age / phrase.duration;
    const emerge = constrain(age / 0.7, 0, 1);
    const left = lerp(phrase.x, destination - phrase.span, progress);
    const rowSpacing = min(size + 5, 118 / max(1, phrase.lines.length - 1));
    noStroke();
    fill(226, 244, 250, 248 * emerge * min(1, (1 - progress) / 0.28));
    phrase.lines.forEach((line, row) => {
      for (const { char, offset } of line.glyphs) {
        const x = left + offset * emerge;
        const y = currentY(x) + row * rowSpacing;
        const slope = atan2(currentY(x + 3) - currentY(x - 3), 6);
        push();
        translate(x, lerp(phrase.y, y, emerge));
        rotate(constrain(slope, -0.3, 0.3));
        if (progress < 0.84) text(char, 0, 0);
        else circle(0, 0, 2.8);
        pop();
      }
    });
  }

  return { setup, update, draw, get energy() { return energy; } };
})();
