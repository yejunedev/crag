import { useCallback, useEffect, useRef, useState } from 'react'
import { createEngine } from '../game/engine'
import { SUMMIT_METERS, TERRAIN } from '../game/terrain'
import { formatTime } from '../lib/format'
import { fetchFallSpots, recordFall, syncRecords } from '../lib/records'
import { usePlayer } from '../lib/player'
import { loadMuted, loadRecord, saveMuted, saveRecord } from '../lib/storage'
import Dialog from './Dialog'
import FootLinks from './FootLinks'
import { SoundIcon, TrophyIcon, UserIcon } from './Icons'
import Link from './Link'

const TOUCH = window.matchMedia('(pointer: coarse)').matches

// 움직이기 시작한 뒤 안내가 사라지기까지. App.css의 .leaving과 맞춘다.
const GUIDE_MS = 5500

export default function Game({ hidden, intro, navigate, restartRef }) {
  const canvasRef = useRef(null)
  const heightRef = useRef(null)
  const timeRef = useRef(null)
  const engineRef = useRef(null)
  const { user, nickname } = usePlayer()
  const bestRef = useRef(null)
  const [muted, setMuted] = useState(loadMuted)
  const [started, setStarted] = useState(false)
  const [guideDone, setGuideDone] = useState(false)
  // null이면 아직 첫 단계를 벗어난 적이 없다.
  const [stage, setStage] = useState(null)
  const [spots, setSpots] = useState([])
  // null | { time, status: 'saving' | 'saved' | 'failed' }
  const [clear, setClear] = useState(null)

  const showBest = () => {
    bestRef.current.textContent = `최고 ${loadRecord().best}m`
  }

  const raiseBest = useCallback((meters) => {
    if (meters <= loadRecord().best) return
    saveRecord({ best: meters })
    showBest()
  }, [])

  // 로그인하거나 로그아웃하면 그 사람의 최고 기록으로 바뀐다.
  useEffect(showBest, [user])

  const saveClear = useCallback(async (time) => {
    setClear({ time, status: 'saving' })
    try {
      await syncRecords()
      // 다른 기록을 올리던 중이었다면 이번 기록이 빠졌을 수 있어 한 번 더 확인한다.
      if (loadRecord().unsentClears.length > 0) await syncRecords()
      setClear((prev) => prev && { ...prev, status: 'saved' })
    } catch {
      setClear((prev) => prev && { ...prev, status: 'failed' })
    }
  }, [])

  useEffect(() => {
    const engine = createEngine(canvasRef.current, {
      // 매 프레임 바뀌는 값은 React를 거치지 않고 바로 쓴다.
      onFrame({ meters, elapsed }) {
        const height = `${Math.floor(meters)}m`
        const time = formatTime(elapsed)
        if (heightRef.current.textContent !== height) heightRef.current.textContent = height
        if (timeRef.current.textContent !== time) timeRef.current.textContent = time
      },
      onStart: () => setStarted(true),
      onReach: raiseBest,
      onStage: setStage,
      onFall(fall) {
        const y = Math.round(fall.meters)
        setSpots((prev) =>
          prev.some((spot) => spot.meters === y)
            ? prev.map((spot) => (spot.meters === y ? { ...spot, count: spot.count + 1 } : spot))
            : [...prev, { meters: y, count: 1 }],
        )
        recordFall(fall).catch(() => {})
        syncRecords().catch(() => {})
      },
      onClear(elapsed) {
        const time = Math.floor(elapsed)
        const { unsentClears, fastest } = loadRecord()
        saveRecord({ unsentClears: [...unsentClears, time], fastest: Math.min(time, fastest ?? time) })
        saveClear(time)
      },
    })
    engineRef.current = engine
    return () => engine.destroy()
  }, [raiseBest, saveClear])

  useEffect(() => {
    let stale = false
    syncRecords().catch(() => {})
    fetchFallSpots()
      .then((loaded) => {
        if (!stale) setSpots(loaded)
      })
      .catch(() => {})
    // 떨어지지 않고 그만두는 경우에도 최고 기록을 남긴다.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') syncRecords().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stale = true
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  useEffect(() => {
    if (!started) return
    const timer = setTimeout(() => setGuideDone(true), GUIDE_MS)
    return () => clearTimeout(timer)
  }, [started])

  useEffect(() => {
    engineRef.current.setSpots(spots)
  }, [spots])

  useEffect(() => {
    engineRef.current.setPaused(hidden || intro || clear !== null)
    engineRef.current.setIntro(intro)
  }, [hidden, intro, clear])

  useEffect(() => {
    engineRef.current.setMuted(muted)
    saveMuted(muted)
  }, [muted])

  const restart = () => {
    syncRecords().catch(() => {})
    engineRef.current.restart()
    setClear(null)
    setStarted(false)
    setGuideDone(false)
    setStage(null)
  }

  useEffect(() => {
    restartRef.current = restart
  })

  // 숨겨진 게임 위에 창이 남지 않도록 새 판으로 돌려놓고 나간다.
  const leave = (to) => {
    restart()
    navigate(to)
  }

  const { name, tip, final } = TERRAIN.stages[stage ?? 0]
  const guide = started ? 'leaving' : 'waiting'

  return (
    <div className="game" hidden={hidden}>
      {!intro && <h1 className="sr-only">CRAG 뚫어뻥 등반 게임</h1>}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`뚫어뻥을 바위에 붙여 ${SUMMIT_METERS}m 정상까지 오르는 게임 화면`}
      />
      <div className="hud" hidden={intro}>
        <strong ref={heightRef}>0m</strong>
        <span ref={timeRef}>0:00</span>
        <span className="hud-best" ref={bestRef} />
        <button
          type="button"
          className="icon-button"
          onClick={() => setMuted(!muted)}
          aria-pressed={muted}
          aria-label="음소거"
        >
          <SoundIcon muted={muted} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => navigate('/ranking')}
          aria-label="랭킹 보기"
        >
          <TrophyIcon />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => navigate('/account')}
          aria-label={user ? '내 계정' : '로그인'}
        >
          <UserIcon />
        </button>
      </div>
      {!intro && (stage !== null || !guideDone) && (
        <p className={stage === null ? `stage ${guide}` : 'stage'} key={stage} role="status">
          {final ? '최종 단계' : `${(stage ?? 0) + 1}단계`}
          <strong>{name}</strong>
          {tip}
        </p>
      )}
      {!intro && !guideDone && (
        <div className={guide}>
          <p className="hint">
            {TOUCH ? '화면을 문지르는 대로 뚫어뻥이 움직여요' : '마우스를 따라 뚫어뻥이 움직여요'}
            <span>앞쪽 바닥에 척 붙이고 뒤로 당기면 나아가요</span>
          </p>
        </div>
      )}
      {!intro && <FootLinks navigate={navigate} />}

      {clear && (
        <Dialog title="최종 단계 클리어" onClose={restart}>
          <div className="clear">
            <p className="clear-time">{formatTime(clear.time)}</p>
            <p>별의 제단에 닿았어요. {nickname}, 대단해요.</p>
            <p className="clear-status" role="status">
              {clear.status === 'saving' && '기록을 저장하는 중…'}
              {clear.status === 'saved' && '랭킹에 기록을 저장했어요.'}
              {clear.status === 'failed' && '기록을 저장하지 못했어요. 이 브라우저에 보관해 두었어요.'}
            </p>
            {clear.status === 'failed' && (
              <button type="button" className="text-button" onClick={() => saveClear(clear.time)}>
                다시 저장
              </button>
            )}
            <button type="button" className="primary" onClick={() => leave('/ranking')}>
              랭킹 보기
            </button>
            <button type="button" className="text-button" onClick={restart}>
              다시 도전
            </button>
            {!user && (
              <Link to="/account" navigate={leave} className="text-button">
                로그인하고 이름 정하기
              </Link>
            )}
          </div>
        </Dialog>
      )}
    </div>
  )
}
