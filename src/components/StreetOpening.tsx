"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type {
  GamePhase,
  LivePositions,
  TimeOfDay,
} from "./street3d/LagosStreetScene";
import {
  NEIGHBOURHOODS,
  NeighbourhoodId,
  PlayRole,
  ROUND_DURATION_SECONDS,
} from "./street3d/cityData";
import { streetAudio } from "@/lib/gameAudio";
import { CityMapOpening } from "./CityMapOpening";
import { CityMinimap } from "./CityMinimap";
import { TouchJoystick } from "./TouchJoystick";
import styles from "./StreetOpening.module.css";

const LagosStreetScene = dynamic(
  () =>
    import("./street3d/LagosStreetScene").then((mod) => mod.LagosStreetScene),
  { ssr: false }
);

type ScreenMode = "map" | "zooming" | "game";

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

export function StreetOpening() {
  const [screenMode, setScreenMode] = useState<ScreenMode>("map");
  const [selectedHoodId, setSelectedHoodId] =
    useState<NeighbourhoodId>("market");
  const [playRole, setPlayRole] = useState<PlayRole>("thief");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("day");
  const [sceneReady, setSceneReady] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isThreatClose, setIsThreatClose] = useState(false);

  const [gamePhase, setGamePhase] = useState<GamePhase>("idle");
  const [countdownStep, setCountdownStep] = useState<number>(3);
  const [roundId, setRoundId] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_DURATION_SECONDS);
  const [collectedTokenIds, setCollectedTokenIds] = useState<string[]>([]);
  const [lastSummary, setLastSummary] = useState<{
    elapsedSeconds: number;
    timeLeft: number;
    collectedCount: number;
  }>({ elapsedSeconds: 0, timeLeft: 0, collectedCount: 0 });

  const joystickRef = useRef({ x: 0, y: 0 });
  const livePositionsRef = useRef<LivePositions>({
    px: NEIGHBOURHOODS.market.playerStart.x,
    pz: NEIGHBOURHOODS.market.playerStart.z,
    cx: NEIGHBOURHOODS.market.policeStart.x,
    cz: NEIGHBOURHOODS.market.policeStart.z,
    thiefSpotted: true,
    lastSeenX: NEIGHBOURHOODS.market.playerStart.x,
    lastSeenZ: NEIGHBOURHOODS.market.playerStart.z,
    lastSeenAge: 0,
  });
  const zoomTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    return () => {
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
      streetAudio.setAmbienceActive(false);
    };
  }, []);

  useEffect(() => {
    streetAudio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const activePlay =
      screenMode === "game" &&
      (gamePhase === "playing" || gamePhase === "countdown");
    streetAudio.setAmbienceActive(activePlay);
  }, [screenMode, gamePhase]);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const beginCountdownRound = useCallback(() => {
    streetAudio.unlock();
    joystickRef.current = { x: 0, y: 0 };
    setIsThreatClose(false);
    setTimeOfDay("day");
    setTimeLeft(ROUND_DURATION_SECONDS);
    setCollectedTokenIds([]);
    setRoundId((id) => id + 1);
    setCountdownStep(3);
    setGamePhase("countdown");
  }, []);

  useEffect(() => {
    if (screenMode !== "game" || gamePhase !== "countdown") return;
    if (!sceneReady) return;

    if (prefersReducedMotion) {
      streetAudio.playCountdown(true);
      setGamePhase("playing");
      return;
    }

    if (countdownStep <= 0) {
      streetAudio.playCountdown(true);
      setGamePhase("playing");
      return;
    }

    streetAudio.playCountdown(false);
    const timer = window.setTimeout(() => {
      setCountdownStep((s) => s - 1);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [screenMode, gamePhase, sceneReady, countdownStep, prefersReducedMotion]);

  const handleStartFromMap = useCallback(() => {
    if (screenMode !== "map") return;
    if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);

    beginCountdownRound();

    if (prefersReducedMotion) {
      setScreenMode("game");
      return;
    }

    setScreenMode("zooming");
    zoomTimerRef.current = window.setTimeout(() => {
      setScreenMode("game");
    }, 700);
  }, [screenMode, beginCountdownRound, prefersReducedMotion]);

  const handleReturnToMap = useCallback(() => {
    if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    joystickRef.current = { x: 0, y: 0 };
    setIsThreatClose(false);
    setTimeOfDay("day");
    setGamePhase("idle");
    setScreenMode("map");
  }, []);

  const togglePause = useCallback(() => {
    setGamePhase((prev) => {
      if (prev === "playing") {
        joystickRef.current = { x: 0, y: 0 };
        setIsThreatClose(false);
        return "paused";
      }
      if (prev === "paused") return "playing";
      return prev;
    });
  }, []);

  const handleGameUpdate = useCallback(
    (nextTimeLeft: number, collectedIds: string[]) => {
      setTimeLeft(nextTimeLeft);
      setCollectedTokenIds(collectedIds);
    },
    []
  );

  const handleGameEnd = useCallback(
    (
      result: "won" | "tagged" | "escaped" | "timeout",
      remaining: number,
      collectedCount: number
    ) => {
      joystickRef.current = { x: 0, y: 0 };
      setIsThreatClose(false);
      setTimeLeft(remaining);
      setLastSummary({
        elapsedSeconds: Math.max(
          1,
          Math.round(ROUND_DURATION_SECONDS - remaining)
        ),
        timeLeft: remaining,
        collectedCount,
      });
      setGamePhase(result);
    },
    []
  );

  const handleTriggerNight = useCallback(() => {
    setTimeOfDay("night");
  }, []);

  useEffect(() => {
    if (screenMode !== "game") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "p" || event.key === "P") {
        if (gamePhase === "playing" || gamePhase === "paused") {
          event.preventDefault();
          togglePause();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screenMode, gamePhase, togglePause]);

  const hood = NEIGHBOURHOODS[selectedHoodId];
  const allTokensCollected = collectedTokenIds.length === hood.tokens.length;
  const isRoundOver =
    gamePhase === "won" ||
    gamePhase === "tagged" ||
    gamePhase === "escaped" ||
    gamePhase === "timeout";
  const showGameHud =
    screenMode === "game" &&
    (gamePhase === "playing" ||
      gamePhase === "paused" ||
      gamePhase === "countdown");

  const finishNameLower =
    selectedHoodId === "market" ? "the suya stand" : hood.finishLabel;

  const countdownInstruction =
    playRole === "police"
      ? `Tag the thief before they get back to ${finishNameLower}.`
      : `Collect 3 tokens · Get back to ${finishNameLower}`;

  const activeObjectiveText =
    playRole === "police"
      ? allTokensCollected
        ? `Cut them off before ${finishNameLower}!`
        : "Intercept and tag the thief"
      : allTokensCollected
        ? `Get back to ${finishNameLower}`
        : `Collect ${hood.tokens.length - collectedTokenIds.length} more ${
            hood.tokens.length - collectedTokenIds.length === 1
              ? "token"
              : "tokens"
          }`;

  const resultTitle =
    playRole === "police"
      ? gamePhase === "won"
        ? "Caught the thief!"
        : gamePhase === "escaped"
          ? "The thief escaped!"
          : "Time’s up!"
      : gamePhase === "won"
        ? "Made it back!"
        : gamePhase === "tagged"
          ? "Tagged!"
          : "Time’s up!";

  const resultBody =
    playRole === "police"
      ? gamePhase === "won"
        ? `You intercepted the thief in ${hood.name} before they could escape.`
        : gamePhase === "escaped"
          ? `The thief collected all three tokens and made it back to ${finishNameLower}.`
          : `The thief evaded capture in ${hood.name} until time ran out.`
      : gamePhase === "won"
        ? `You beat the chase across ${hood.name} and reached ${hood.finishLabel}.`
        : gamePhase === "tagged"
          ? `The officer caught up to you on the street in ${hood.name}.`
          : `The clock ran out before you could finish the run in ${hood.name}.`;

  return (
    <div
      className={styles.stage}
      data-screen={screenMode}
      data-scene-ready={sceneReady}
    >
      {/* Continuous 3D Lagos City Canvas */}
      <div
        className={styles.street3dWrap}
        role="img"
        aria-label={`3D Lagos city chase in ${hood.name}`}
      >
        <LagosStreetScene
          cameraView={screenMode === "map" ? "opening" : "game"}
          timeOfDay={timeOfDay}
          neighbourhoodId={selectedHoodId}
          playRole={playRole}
          prefersReducedMotion={prefersReducedMotion}
          gamePhase={gamePhase}
          roundId={roundId}
          collectedTokenIds={collectedTokenIds}
          joystickRef={joystickRef}
          livePositionsRef={livePositionsRef}
          onSceneReady={handleSceneReady}
          onGameUpdate={handleGameUpdate}
          onGameEnd={handleGameEnd}
          onTriggerNight={handleTriggerNight}
          onThreatChange={setIsThreatClose}
        />
      </div>

      {/* Paired visual edge cue when close enough to threaten/land a tag */}
      {screenMode === "game" && gamePhase === "playing" && isThreatClose && (
        <div className={styles.threatVignette} aria-hidden="true" />
      )}

      {/* Full-Screen Illustrated Cartographic City Map Opening with Role Choice */}
      <CityMapOpening
        selectedId={selectedHoodId}
        playRole={playRole}
        visible={screenMode !== "game"}
        zooming={screenMode === "zooming"}
        muted={muted}
        prefersReducedMotion={prefersReducedMotion}
        onSelectNeighbourhood={setSelectedHoodId}
        onSelectRole={setPlayRole}
        onToggleMute={toggleMute}
        onStartGame={handleStartFromMap}
      />

      {/* Compact In-Game HUD: Time, Tokens, Role-Aware Objective & Pause */}
      {showGameHud && (
        <header className={styles.gameHud} aria-label="Game status">
          <div className={styles.hudLeft}>
            <div className={styles.gameStats}>
              <div
                className={`${styles.statChip} ${
                  timeLeft <= 15 ? styles.statUrgent : ""
                }`}
                aria-label="Time remaining"
              >
                <span className={styles.statLabel}>Time</span>
                <span className={styles.statValue}>{formatClock(timeLeft)}</span>
              </div>

              <div
                className={styles.statChip}
                aria-label={
                  playRole === "police" ? "Thief tokens" : "Tokens collected"
                }
              >
                <span className={styles.statLabel}>
                  {playRole === "police" ? "Stolen" : "Tokens"}
                </span>
                <span className={styles.statValue}>
                  {collectedTokenIds.length} / {hood.tokens.length}
                </span>
              </div>
            </div>

            <p
              className={`${styles.objectiveBanner} ${
                allTokensCollected ? styles.objectiveReturn : ""
              }`}
              aria-live="polite"
            >
              {activeObjectiveText}
            </p>
          </div>

          <button
            type="button"
            className={styles.pauseButton}
            onClick={togglePause}
            disabled={gamePhase === "countdown"}
          >
            {gamePhase === "paused" ? "Resume" : "Pause"}
          </button>
        </header>
      )}

      {/* Short 3-2-1 Countdown Overlay with clear role instruction */}
      {screenMode === "game" && gamePhase === "countdown" && (
        <div className={styles.countdownOverlay} aria-live="assertive">
          <span className={styles.countdownHood}>
            {hood.name} · {playRole === "police" ? "Police" : "Thief"}
          </span>
          <span className={styles.countdownNum}>
            {!sceneReady ? "…" : countdownStep > 0 ? countdownStep : "GO!"}
          </span>
          <span className={styles.countdownGoal}>{countdownInstruction}</span>
        </div>
      )}

      {/* Touch Joystick & Compact Minimap */}
      <TouchJoystick
        vectorRef={joystickRef}
        active={screenMode === "game" && gamePhase === "playing"}
      />
      <CityMinimap
        neighbourhoodId={selectedHoodId}
        playRole={playRole}
        collectedTokenIds={collectedTokenIds}
        livePositionsRef={livePositionsRef}
        active={showGameHud}
      />

      {/* Pause Menu: Resume, Restart, Mute Sound, City Map */}
      {screenMode === "game" && gamePhase === "paused" && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Game paused"
        >
          <div className={styles.modalCard}>
            <h2 className={styles.modalTitle}>Paused</h2>
            <p className={styles.modalBody}>
              {hood.name} ({playRole === "police" ? "Police" : "Thief"}) ·{" "}
              {formatClock(timeLeft)} left · {collectedTokenIds.length}/
              {hood.tokens.length} tokens
            </p>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.primaryModalBtn}
                onClick={togglePause}
              >
                Resume
              </button>
              <button
                type="button"
                className={styles.secondaryModalBtn}
                onClick={beginCountdownRound}
              >
                Restart
              </button>
              <button
                type="button"
                className={styles.secondaryModalBtn}
                aria-pressed={muted}
                onClick={toggleMute}
              >
                {muted ? "Unmute sound" : "Mute sound"}
              </button>
              <button
                type="button"
                className={styles.secondaryModalBtn}
                onClick={handleReturnToMap}
              >
                City map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results Screen: Replay same role or switch sides from City Map */}
      {screenMode === "game" && isRoundOver && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Round result"
        >
          <div className={styles.modalCard}>
            <h2 className={styles.modalTitle}>{resultTitle}</h2>
            <p className={styles.modalBody}>{resultBody}</p>

            <div className={styles.resultMetrics}>
              <div className={styles.resultMetric}>
                <span className={styles.resultMetricLabel}>
                  {playRole === "police" ? "Tokens stolen" : "Tokens"}
                </span>
                <span className={styles.resultMetricVal}>
                  {lastSummary.collectedCount} / {hood.tokens.length}
                </span>
              </div>
              <div className={styles.resultMetric}>
                <span className={styles.resultMetricLabel}>Round time</span>
                <span className={styles.resultMetricVal}>
                  {formatClock(lastSummary.elapsedSeconds)}
                </span>
              </div>
            </div>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.primaryModalBtn}
                onClick={beginCountdownRound}
              >
                Play again
              </button>
              <button
                type="button"
                className={styles.secondaryModalBtn}
                onClick={handleReturnToMap}
              >
                City map
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
