/**
 * Generate Neural Audio for Placement Listening Section
 * Single source of truth: reads audioScript directly from content/placement_test.js
 */
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const placement = require('../content/placement_test.js');
const audioDir = path.join(__dirname, '../content/audio');

if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });

function resolveUvBin() {
  if (process.env.UV_BIN && fs.existsSync(process.env.UV_BIN)) return process.env.UV_BIN;
  const localUv = path.join(os.homedir(), '.local/bin/uv');
  if (fs.existsSync(localUv)) return localUv;
  return 'uv';
}

const VOICES = [
  'en-US-GuyNeural',
  'en-US-JennyNeural',
  'en-US-ChristopherNeural',
  'en-US-AriaNeural'
];

const prompts = [
  {
    id: 'pt-test-audio',
    voice: 'en-US-JennyNeural',
    text: 'Welcome to stemOS. Audio check complete. Your speakers and speech synthesis are working perfectly.'
  }
];

const baseListening = (placement.questions || []).filter(q => q.section === 'listening');
const bankListening = Object.values((placement.reactiveBank && placement.reactiveBank.listening) || {}).flat();

[...baseListening, ...bankListening].forEach((item, idx) => {
  if (!item || !item.id || !item.audioScript) {
    throw new Error(`Listening item missing id or audioScript: ${JSON.stringify(item)}`);
  }
  prompts.push({
    id: item.id,
    voice: VOICES[idx % VOICES.length],
    text: item.audioScript
  });
});

const uvBin = resolveUvBin();
console.log(`🎙️ Generating ${prompts.length} High-Fidelity US Neural Audio assets from content/placement_test.js...`);

prompts.forEach(p => {
  const mp3Path = path.join(audioDir, `${p.id}.mp3`);
  console.log(`Generating ${p.id}.mp3 (${p.voice}): "${p.text}"`);
  execFileSync(
    uvBin,
    [
      'run',
      '--with', 'edge-tts',
      'edge-tts',
      '--voice', p.voice,
      '--rate=-4%',
      '--text', p.text,
      '--write-media', mp3Path
    ],
    { stdio: 'inherit' }
  );
  const sz = fs.statSync(mp3Path).size;
  if (sz < 10240) {
    throw new Error(`Generated MP3 ${p.id}.mp3 too small (${sz} bytes)`);
  }
});

console.log(`✅ All ${prompts.length} placement audio assets successfully generated!`);
