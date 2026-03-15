// ===== MORSE CODE MAP =====
const MORSE_MAP = {
  'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.',
  'G': '--.', 'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..',
  'M': '--', 'N': '-.', 'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.',
  'S': '...', 'T': '-', 'U': '..-', 'V': '...-', 'W': '.--', 'X': '-..-',
  'Y': '-.--', 'Z': '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
  '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...',
  ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..__.-',
  '"': '.-..-.', '$': '...-..-', '@': '.--.-.',
};

const REVERSE_MAP = {};
Object.entries(MORSE_MAP).forEach(([k, v]) => REVERSE_MAP[v] = k);

// ===== STATE =====
let audioCtx = null;
let isPlaying = false;
let stopFlag = false;
let wpm = 15;
let volume = 0.7;
let frequency = 650;
let tapTimeout = null;
let tapStart_time = 0;
let tapMorse = '';
let currentMode = 'toMorse'; // or 'toText'

// ===== BACKGROUND PARTICLES =====
function initParticles() {
  const layer = document.getElementById('bgLayer');
  const symbols = ['.','-','...','.-','-..','---','...-','.--.','--..'];
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('div');
    p.className = 'bg-particle';
    p.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDuration = (12 + Math.random() * 20) + 's';
    p.style.animationDelay = (Math.random() * 15) + 's';
    p.style.fontSize = (9 + Math.random() * 8) + 'px';
    layer.appendChild(p);
  }
}

// ===== TRANSLATION =====
function textToMorse(text) {
  return text.toUpperCase().split('').map(char => {
    if (char === ' ') return '/';
    return MORSE_MAP[char] || '?';
  }).join(' ');
}

function morseToText(morse) {
  return morse.trim().split(' / ').map(word =>
    word.split(' ').map(code => REVERSE_MAP[code] || '?').join('')
  ).join(' ');
}

function onTextInput() {
  const text = document.getElementById('textInput').value;
  document.getElementById('charCount').textContent = text.length + ' chars';
  if (currentMode === 'toMorse') {
    convertToMorse();
  }
}

function convertToMorse() {
  currentMode = 'toMorse';
  document.getElementById('btnToMorse').classList.add('active');
  document.getElementById('btnToText').classList.remove('active');
  const text = document.getElementById('textInput').value;
  const output = document.getElementById('morseOutput');
  if (!text.trim()) {
    output.innerHTML = '<span class="placeholder-text">Morse code will appear here…</span>';
    return;
  }
  const morse = textToMorse(text);
  output.innerHTML = '';
  morse.split(' ').forEach((part, i) => {
    const span = document.createElement('span');
    span.className = 'morse-char';
    span.dataset.index = i;
    span.textContent = part + ' ';
    output.appendChild(span);
  });
  buildFlashSequence(morse);
}

function convertToText() {
  currentMode = 'toText';
  document.getElementById('btnToText').classList.add('active');
  document.getElementById('btnToMorse').classList.remove('active');
  const morse = document.getElementById('textInput').value;
  const output = document.getElementById('morseOutput');
  if (!morse.trim()) {
    output.innerHTML = '<span class="placeholder-text">Text will appear here…</span>';
    return;
  }
  const text = morseToText(morse);
  output.textContent = text;
}

function clearAll() {
  document.getElementById('textInput').value = '';
  document.getElementById('morseOutput').innerHTML = '<span class="placeholder-text">Morse code will appear here…</span>';
  document.getElementById('charCount').textContent = '0 chars';
  document.getElementById('flashSequence').innerHTML = '';
  tapMorse = '';
  document.getElementById('tapResult').textContent = '';
}

function copyOutput() {
  const text = document.getElementById('morseOutput').textContent;
  if (!text || text.includes('will appear here')) return;
  navigator.clipboard.writeText(text).then(() => {
    const status = document.getElementById('copyStatus');
    status.classList.add('show');
    setTimeout(() => status.classList.remove('show'), 2000);
  });
}

function swapContent() {
  const inputEl = document.getElementById('textInput');
  const outputEl = document.getElementById('morseOutput');
  const outputText = outputEl.textContent;
  if (outputText && !outputText.includes('will appear here')) {
    inputEl.value = outputText.trim();
    document.getElementById('charCount').textContent = inputEl.value.length + ' chars';
    currentMode = currentMode === 'toMorse' ? 'toText' : 'toMorse';
    if (currentMode === 'toMorse') convertToMorse(); else convertToText();
  }
}

function reverseTranslation() {
  swapContent();
}

// ===== AUDIO =====
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function dotDuration() { return 60 / (wpm * 50); } // seconds

async function beep(duration) {
  return new Promise(resolve => {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.005);
    gain.gain.setValueAtTime(volume, ctx.currentTime + duration - 0.005);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
    setTimeout(resolve, duration * 1000);
  });
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getMorseString() {
  const el = document.getElementById('morseOutput');
  const text = el.textContent;
  if (!text || text.includes('will appear here')) return '';
  return text.trim();
}

async function playMorse() {
  const morseStr = getMorseString();
  if (!morseStr) {
    document.getElementById('playStatus').textContent = 'No morse code to play';
    return;
  }
  const dot = dotDuration();
  const dash = dot * 3;
  const symGap = dot;
  const charGap = dot * 3;
  const wordGap = dot * 7;

  const chars = document.querySelectorAll('.morse-char');
  let charIdx = 0;

  for (const token of morseStr.split(' ')) {
    if (stopFlag) break;

    if (token === '/') {
      await sleep(wordGap * 1000);
      charIdx++;
      continue;
    }

    if (chars[charIdx]) {
      chars.forEach(c => c.classList.remove('highlight'));
      chars[charIdx].classList.add('highlight');
    }

    for (let i = 0; i < token.length; i++) {
      if (stopFlag) break;
      const sym = token[i];
      if (sym === '.') {
        flashOrb(dot * 1000);
        await beep(dot);
      } else if (sym === '-') {
        flashOrb(dash * 1000);
        await beep(dash);
      }
      if (i < token.length - 1) await sleep(symGap * 1000);
    }
    await sleep(charGap * 1000);
    charIdx++;
  }

  document.querySelectorAll('.morse-char').forEach(c => c.classList.remove('highlight'));
}

function flashOrb(duration) {
  const orb = document.getElementById('flashOrb');
  orb.classList.add('flash');
  setTimeout(() => orb.classList.remove('flash'), duration);
}

async function togglePlay() {
  if (isPlaying) {
    stopFlag = true;
    isPlaying = false;
    document.getElementById('playIcon').textContent = '▶';
    document.getElementById('playStatus').textContent = 'Stopped';
    document.getElementById('playBtn').classList.remove('playing');
    return;
  }

  const morseStr = getMorseString();
  if (!morseStr) {
    document.getElementById('playStatus').textContent = 'Generate Morse code first!';
    return;
  }

  stopFlag = false;
  isPlaying = true;
  document.getElementById('playIcon').textContent = '■';
  document.getElementById('playStatus').textContent = 'Transmitting…';
  document.getElementById('playBtn').classList.add('playing');

  await playMorse();

  if (!stopFlag) {
    isPlaying = false;
    document.getElementById('playIcon').textContent = '▶';
    document.getElementById('playStatus').textContent = 'Transmission complete';
    document.getElementById('playBtn').classList.remove('playing');
  }
}

function updateWPM(val) {
  wpm = parseInt(val);
  document.getElementById('wpmVal').textContent = val;
}

function updateVol(val) {
  volume = parseInt(val) / 100;
  document.getElementById('volVal').textContent = val + '%';
}

function updateFreq(val) {
  frequency = parseInt(val);
  document.getElementById('freqVal').textContent = val;
}

// ===== FLASH SEQUENCE =====
function buildFlashSequence(morse) {
  const container = document.getElementById('flashSequence');
  container.innerHTML = '';
  morse.split('').forEach(sym => {
    const el = document.createElement('div');
    if (sym === '.') el.className = 'flash-dot';
    else if (sym === '-') el.className = 'flash-dash';
    else if (sym === ' ') el.className = 'flash-space';
    if (sym !== ' ') container.appendChild(el);
  });
}

// ===== TAP INPUT =====
function tapStart(e) {
  if (e) e.preventDefault();
  tapStart_time = Date.now();
  document.getElementById('tapBtn').classList.add('pressing');
  clearTimeout(tapTimeout);
}

function tapEnd(e) {
  if (e) e.preventDefault();
  const duration = Date.now() - tapStart_time;
  document.getElementById('tapBtn').classList.remove('pressing');

  if (duration < 200) {
    tapMorse += '.';
  } else {
    tapMorse += '-';
  }

  document.getElementById('tapResult').textContent = tapMorse;

  clearTimeout(tapTimeout);
  tapTimeout = setTimeout(() => {
    tapMorse += ' ';
    const r = document.getElementById('tapResult');
    r.textContent = tapMorse.trim();

    clearTimeout(tapTimeout);
    tapTimeout = setTimeout(() => {
      // word gap
      tapMorse += '/ ';
      // convert and show
      const decoded = morseToText(tapMorse.trim());
      r.textContent = tapMorse.trim() + ' → ' + decoded;
    }, 800);
  }, 400);
}

// ===== REFERENCE TABLE =====
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const NUMBERS = '0123456789'.split('');
const PUNCTUATION = ['.', ',', '?', "'", '!', '/', '(', ')', '&', ':', ';', '=', '+', '-', '"', '@'];

function buildRef(chars) {
  const grid = document.getElementById('refGrid');
  grid.innerHTML = '';
  chars.forEach(char => {
    const morse = MORSE_MAP[char];
    if (!morse) return;
    const card = document.createElement('div');
    card.className = 'ref-card';
    card.innerHTML = `<span class="ref-char">${char}</span><span class="ref-morse">${morse}</span>`;
    card.onclick = () => playChar(char, morse);
    grid.appendChild(card);
  });
}

function showRef(type, btn) {
  document.querySelectorAll('.ref-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  if (type === 'letters') buildRef(LETTERS);
  else if (type === 'numbers') buildRef(NUMBERS);
  else if (type === 'punctuation') buildRef(PUNCTUATION);
}

async function playChar(char, morse) {
  if (isPlaying) return;
  const dot = dotDuration();
  const dash = dot * 3;
  const gap = dot;

  for (let i = 0; i < morse.length; i++) {
    const sym = morse[i];
    if (sym === '.') { flashOrb(dot * 1000); await beep(dot); }
    else if (sym === '-') { flashOrb(dash * 1000); await beep(dash); }
    if (i < morse.length - 1) await sleep(gap * 1000);
  }
}

// ===== THEME TOGGLE =====
function initTheme() {
  const btn = document.getElementById('themeToggle');
  const icon = btn.querySelector('.theme-icon');
  let isDark = true;

  btn.onclick = () => {
    isDark = !isDark;
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    icon.textContent = isDark ? '☾' : '☀';
  };
}

// ===== HERO SIGNAL ANIMATION =====
const HERO_WORDS = [
  { text: 'HELLO', morse: '.... . .-.. .-.. ---' },
  { text: 'MORSE', morse: '-- --- .-. ... .' },
  { text: 'SIGNAL', morse: '... .. --. -. .- .-..' },
  { text: 'ENCODE', morse: '. -. -.-. --- -.. .' },
  { text: 'DECODE', morse: '-.. . -.-. --- -.. .' },
];
let heroIdx = 0;

function animateHero() {
  heroIdx = (heroIdx + 1) % HERO_WORDS.length;
  const { text, morse } = HERO_WORDS[heroIdx];
  document.querySelector('.signal-morse').textContent = morse;
  document.querySelector('.signal-text').textContent = text;
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  initTheme();
  buildRef(LETTERS);
  setInterval(animateHero, 3000);

  // Real-time translate on input
  const input = document.getElementById('textInput');
  input.addEventListener('input', () => {
    onTextInput();
  });
});
