// 음원 파일 없이 Web Audio로 만드는 효과음.
export function createSound() {
  let ctx = null
  let master, noise, scrape, wind
  let muted = false
  let paused = false
  let lastHit = 0

  function loopNoise(type, frequency, q) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(master)
    source.start()
    return { filter, gain }
  }

  function setup() {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext
    if (!AudioContext) return
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    scrape = loopNoise('bandpass', 1500, 1.4)
    wind = loopNoise('lowpass', 300, 0.8)
    applyMaster()
  }

  const applyMaster = () =>
    ctx && master.gain.setTargetAtTime(muted || paused ? 0 : 0.7, ctx.currentTime, 0.03)

  function blip(from, to, length, volume) {
    if (ctx?.state !== 'running') return
    const now = ctx.currentTime
    const tone = ctx.createOscillator()
    const gain = ctx.createGain()
    tone.frequency.setValueAtTime(from * (0.92 + Math.random() * 0.16), now)
    tone.frequency.exponentialRampToValueAtTime(to, now + length)
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + length)
    tone.connect(gain).connect(master)
    tone.start(now)
    tone.stop(now + length)
    tone.onended = () => gain.disconnect()
  }

  return {
    // 브라우저는 누르기 전에는 소리를 허용하지 않아 입력이 있을 때마다 불러 준다.
    unlock() {
      if (!ctx) setup()
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
    },
    setMuted(value) {
      muted = value
      applyMaster()
    },
    setPaused(value) {
      paused = value
      applyMaster()
    },
    // power: 0~1. 고무는 짧게, 몸은 낮고 묵직하게 울린다.
    hit(part, power) {
      if (ctx?.state !== 'running') return
      const now = ctx.currentTime
      if (now - lastHit < 0.045) return
      lastHit = now
      const heavy = part === 'slime'
      const length = heavy ? 0.24 : 0.12
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.12 + power * 0.75, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + length)
      gain.connect(master)

      const thud = ctx.createOscillator()
      thud.type = heavy ? 'sine' : 'triangle'
      const pitch = (heavy ? 105 : 230) * (0.9 + Math.random() * 0.2)
      thud.frequency.setValueAtTime(pitch, now)
      thud.frequency.exponentialRampToValueAtTime(pitch * 0.42, now + length)
      thud.connect(gain)
      thud.start(now)
      thud.stop(now + length)

      const grit = ctx.createBufferSource()
      grit.buffer = noise
      const filter = ctx.createBiquadFilter()
      filter.type = heavy ? 'lowpass' : 'bandpass'
      filter.frequency.value = heavy ? 420 : 1900
      grit.connect(filter).connect(gain)
      grit.start(now, Math.random() * 1.5, length)
      thud.onended = () => gain.disconnect()
    },
    // 고무가 붙을 때: 척
    stick() {
      blip(190, 95, 0.09, 0.34)
    },
    // 고무가 떨어질 때: 뽁
    pop() {
      blip(330, 940, 0.075, 0.4)
    },
    // 버섯과 구름: 통
    bounce() {
      blip(210, 620, 0.22, 0.42)
    },
    // 철퇴: 쿵
    knock() {
      blip(260, 55, 0.24, 0.6)
    },
    // 대포에 들어갈 때와 쏠 때
    load() {
      blip(140, 90, 0.16, 0.4)
    },
    boom() {
      blip(170, 38, 0.4, 0.8)
    },
    // 마법 문
    warp() {
      blip(320, 1500, 0.35, 0.3)
    },
    // 얼음판에 금이 갈 때와 부서질 때
    crack() {
      blip(2100, 900, 0.05, 0.14)
    },
    shatter() {
      blip(2600, 420, 0.2, 0.2)
      blip(1700, 300, 0.26, 0.16)
    },
    // 매 프레임 부르는 이어지는 소리. 0~1
    drive(scrapeLevel, windLevel) {
      if (!ctx) return
      const now = ctx.currentTime
      scrape.gain.gain.setTargetAtTime(scrapeLevel * 0.26, now, 0.03)
      scrape.filter.frequency.setTargetAtTime(1000 + scrapeLevel * 1500, now, 0.05)
      wind.gain.gain.setTargetAtTime(windLevel * 0.6, now, 0.12)
      wind.filter.frequency.setTargetAtTime(220 + windLevel * 1100, now, 0.12)
    },
    destroy() {
      ctx?.close().catch(() => {})
      ctx = null
    },
  }
}
