let synth;
let delay;
let filter;
let letters = ["a", "w", "s", "e", "d", "f", "t", "g", "y", "h", "u", "j", "k"];
let keysDown = [];

function setup() {
  createCanvas(windowWidth, windowHeight);
synth = new Tone.PolySynth();

synth.volume.value = -10;

synth.set({
  oscillator: {
    type: "sine"
    //weverbv
    //Oscillator：声音从哪里来" 
  },
  envelope: {
    //Envelope：声音如何发生变化？
    attack: 0.05,
    //按下琴键几乎立刻达到最大音量
    decay: 0.2,
    //随后在 1 秒内衰减到零
    sustain: 0.5,
    //按住按键也不会保持持续音量，因为 sustain: 0
    release: 1.5
    //松开按键后，释放阶段设置为 1 秒；实际听到多长的尾音也取决于松键时包络已衰减到什么程度
  }
});

delay = new Tone.FeedbackDelay();
//Delay：添加回声
delay.set({
  delayTime: 0.3,
  //每次回声的间隔
  feedback: 0.4,
  //将延迟声音反馈回延迟器的比例，0.4表示回声逐渐减弱
  wet: 0.5
  //效果声与原声的混合程度，约一半原声、一半效果声
});

filter = new Tone.Filter().toDestination();
//Filter：过滤某些频率
filter.set({
  type: "lowpass",
  //lowpass 代表低通滤波器。让较低频率更容易通过，同时逐渐削弱较高频率。低通滤波可以创造一种闷闷的、遥远的、水下的感觉
  frequency: 1000,
  //frequency: 1000 指定滤波器的截止频率为 1000 Hz，并不意味着高于 1000 Hz 的声音会被完全切掉。
  Q: 1
  //影响滤波器截止频率附近的共振特征。
});
}

function keyFreq(steps) {
  return (261.63/4) * pow(2, steps / 12);
}

function draw() {
  background(30);

  let cutoff = map(mouseX, 0, width, 100, 8000, true);
  filter.set({frequency: cutoff})

  let keyWidth = width / letters.length;

  for (let i = 0; i < letters.length; i++) {
    fill(240);
    rect(i * keyWidth, 0, keyWidth, 120);

    fill(30);
    textAlign(CENTER, CENTER);
    text(letters[i], i * keyWidth + keyWidth / 2, 100);
  }
}

function keyPressed(event) {
  Tone.start();
  let letter = event.key.toLowerCase();

  for (let i = 0; i < letters.length; i++) {
    if (letter === letters[i] && !keysDown[i]) {
      keysDown[i] = true;
      synth.triggerAttack(keyFreq(i));
    }
  }
}

function keyReleased(event) {
  let letter = event.key.toLowerCase();

  for (let i = 0; i < letters.length; i++) {
    if (letter === letters[i] && keysDown[i]) {
      keysDown[i] = false;
      synth.triggerRelease(keyFreq(i));
    }
  }
}
