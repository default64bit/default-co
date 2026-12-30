import { useId, useRef, type PointerEvent, type ReactNode, type SyntheticEvent } from "react";
import { KEYPAD_KEYS, type Keycap, type SocialChannel } from "@/lib/console/types";
import { getPrinterStatusLabel, getSocialLinkConfig } from "@/lib/console/controller";
import type { ConsoleHardwareState } from "./ConsoleShell";
import {
  bounds,
  capTilt,
  caseLeft,
  dialIndexOffset,
  socialChannels,
  units,
} from "./hardwareLayout";
import { SignalMonitor } from "./SignalMonitor";

const socialNames = { github: "GitHub", linkedin: "LinkedIn", email: "Email" };

function keyEvents(
  { keyContact, reducedMotion, layout }: ConsoleHardwareState,
  key: Keycap | SocialChannel,
  press?: (down: boolean) => void,
) {
  const reset = ({ currentTarget }: SyntheticEvent<HTMLElement>) => {
    if (keyContact.get()?.key === key) keyContact.set(null);
    currentTarget.style.removeProperty("--touch-x");
    currentTarget.style.removeProperty("--touch-y");
    press?.(false);
  };
  const track = (event: PointerEvent<HTMLElement>) => {
    const { currentTarget, clientX, clientY, type } = event;
    if (currentTarget.matches(":disabled")) return reset(event);
    if (type === "pointerdown" && event.button !== 0) return;
    if (type === "pointerup" && event.pointerType === "touch") return reset(event);
    if (type === "pointerdown" || type === "pointerup") press?.(type === "pointerdown");
    const last = keyContact.get();
    const down =
      type === "pointerdown" || (type === "pointermove" && last?.key === key && last.down);
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const axis = (offset: number, size: number) =>
      reducedMotion || !size ? 0 : Math.max(-1, Math.min(1, (2 * offset) / size - 1));
    const x = axis(clientX - left, width);
    const y = axis(clientY - top, height);
    keyContact.set({ key, x, y, down });
    const tilt = press ? capTilt(layout.controls[key], layout.scale, x, y) : { x, y };
    currentTarget.style.setProperty("--touch-x", String(tilt.x));
    currentTarget.style.setProperty("--touch-y", String(tilt.y));
  };
  return {
    onPointerEnter: track,
    onPointerMove: track,
    onPointerDown: track,
    onPointerUp: track,
    onPointerLeave: reset,
    onPointerCancel: reset,
    onBlur: reset,
  };
}

export function HardwareControls({
  state,
  signalGlass,
}: {
  state: ConsoleHardwareState;
  signalGlass: ReactNode;
}) {
  const { isMobileLayout: mobile, printerState, safetyCoverOpen } = state;
  const layout = state.layout;
  const printerLabel = getPrinterStatusLabel(printerState);
  const asset = (name: string) => `url(/console/${mobile ? "mobile-" : ""}${name}.svg)`;
  const printing = printerState !== "ready";
  const contact = (key: Keycap) => keyEvents(state, key, (down) => state.onCapContact(key, down));

  return (
    <nav aria-label="Console Hardware Controls" className="hardware">
      <TextSizeWheel state={state} />
      <SignalMonitor state={state}>{signalGlass}</SignalMonitor>
      <div
        role="group"
        aria-label="Power Controls"
        className="rocker"
        style={bounds(layout.controls.rocker)}
      >
        <span className="power-label">
          <i className="led" /> POWER
        </span>
        <button
          className="guard"
          aria-label="Toggle Safety Cover"
          aria-expanded={safetyCoverOpen}
          title={safetyCoverOpen ? "Close safety cover" : "Open safety cover"}
          onClick={state.onToggleSafetyCover}
        >
          <span className="sr-only">{safetyCoverOpen ? "Cover OPEN · ALERT" : "Safety Cover"}</span>
        </button>
        <button
          aria-label="Toggle Power Switch"
          aria-pressed={state.power === "on"}
          onClick={state.onTogglePowerSwitch}
          tabIndex={safetyCoverOpen ? 0 : -1}
        >
          <span>off</span>
          <span>on</span>
        </button>
      </div>
      {(!mobile || !state.showPrinter) && (
        <div role="group" aria-label="Navigation Keypad" className="module">
          <div className="well" style={bounds(layout.panel)} />
          {KEYPAD_KEYS.map((key) => (
            <button
              key={key}
              aria-label={`Navigation Keypad ${key}`}
              className={`cap cap-${key}`}
              style={bounds(layout.controls[key])}
              aria-pressed={!!state.activeKeys[key]}
              {...contact(key)}
              onClick={(event) => state.onPressKeypad(key, event.detail > 0)}
            >
              <span className="cap-face">
                {key === "Esc" || key === "Clear" || key === "Enter" ? (
                  key
                ) : (
                  <i style={{ backgroundImage: asset(key.toLowerCase()) }} />
                )}
              </span>
            </button>
          ))}
        </div>
      )}
      <div role="group" aria-label="Social Deck">
        {socialChannels.map((channel) => {
          const { href, external } = getSocialLinkConfig(channel);
          return (
            <a
              key={channel}
              aria-label={`Social Deck ${socialNames[channel]}`}
              href={href}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              data-pressed={state.activeSocial === channel}
              draggable={false}
              {...keyEvents(state, channel)}
              onClick={() => state.onSocialAction(channel)}
              className="social"
              style={bounds(layout.controls[channel])}
            >
              <span aria-hidden="true">
                <i style={{ backgroundImage: asset(channel) }} />
              </span>
            </a>
          );
        })}
      </div>
      {(!mobile || state.showPrinter) && (
        <div role="group" aria-label="Thermal Printer" className="module printer">
          <div className="well" style={bounds(layout.printer)} />
          <button
            aria-label="Download PDF CV"
            className="cap cap-download"
            style={bounds(layout.controls.download)}
            data-pressed={!!state.activeKeys.download}
            {...contact("download")}
            disabled={state.power !== "on" || printing}
            onClick={(event) => state.onTriggerPrinter(event.detail > 0)}
          >
            <span className="cap-face">Download PDF</span>
          </button>
          <span
            className="printer-status"
            aria-label={`Thermal Printer status ${printerLabel}`}
            style={bounds([
              layout.controls.download[0],
              layout.controls.download[1] + layout.controls.download[3],
              layout.controls.download[2],
              mobile ? 27 : 30,
            ])}
          >
            <i className="led" /> {printerLabel}
          </span>
          <div className="outlet" aria-hidden="true" style={bounds(layout.slot)}>
            <div className="paper" style={{ backgroundImage: asset("receipt") }}>
              <span>CURRICULUM VITAE</span>
              <strong>
                CV
                <i style={{ backgroundImage: asset("barcode") }} />
              </strong>
            </div>
          </div>
        </div>
      )}
      {mobile && (
        <button
          role="switch"
          aria-label="Keyboard / CV"
          aria-checked={state.showPrinter}
          className="module-switch"
          style={bounds(layout.controls.selector)}
          disabled={printing}
          onClick={state.onToggleModule}
        >
          <span>KEYS</span>
          <span>CV</span>
          <i style={{ backgroundImage: asset("slider"), height: units(43.7) }} />
        </button>
      )}
    </nav>
  );
}

function TextSizeWheel({ state }: { state: ConsoleHardwareState }) {
  const { layout, textSize, onStepTextSize, onCycleTextSize } = state;
  const description = useId();
  const drag = useRef({ pointer: -1, x: 0, y: 0, moved: false });
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (drag.current.pointer === event.pointerId) drag.current.pointer = -1;
  };

  return (
    <div
      className="wheel"
      role="group"
      aria-label="Text-Size Wheel"
      style={bounds(layout.controls.wheel)}
    >
      <button
        aria-label="Decrease text size (A-)"
        disabled={textSize === 0}
        onClick={() => onStepTextSize(-1)}
      >
        A-
      </button>
      <button
        className="dial"
        aria-label="Cycle text size"
        aria-describedby={description}
        title="Drag or tap to change text size"
        style={{ flexBasis: units(94 * layout.dialScale) }}
        onPointerDown={(event) => {
          if (event.button !== 0 || drag.current.pointer !== -1) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          drag.current = {
            pointer: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            moved: false,
          };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (start.pointer !== event.pointerId) return;
          const dx = event.clientX - start.x;
          const dy = start.y - event.clientY;
          const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
          // Allow a little finger movement on taps, then step once per 20px.
          if (Math.abs(distance) < 6) return;
          start.moved = true;
          if (Math.abs(distance) < 20) return;
          start.x = event.clientX;
          start.y = event.clientY;
          const step = distance > 0 ? 1 : -1;
          if (textSize + step >= 0 && textSize + step <= 2) onStepTextSize(step);
        }}
        onLostPointerCapture={release}
        onPointerUp={release}
        onPointerCancel={release}
        onClick={(event) => {
          if (event.detail === 0 || !drag.current.moved) onCycleTextSize();
        }}
        onKeyDown={(event) => {
          const increase = event.key === "ArrowUp" || event.key === "ArrowRight";
          if (!increase && event.key !== "ArrowDown" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          event.stopPropagation();
          if (increase ? textSize < 2 : textSize > 0) onStepTextSize(increase ? 1 : -1);
        }}
      >
        <span
          className="dial-track"
          aria-hidden="true"
          style={{
            width: units(caseLeft * layout.dialScale),
            height: units(94 * layout.dialScale),
          }}
        >
          <svg viewBox="0 0 41 94">
            {[-1, 0, 1].map((i) => (
              <path
                key={i}
                transform={`translate(0 ${47 + i * dialIndexOffset})`}
                d="M33 0h6"
                stroke="currentColor"
                strokeWidth={1.6}
              />
            ))}
          </svg>
          <span className="dial-fallback">
            <i
              style={{
                translate: `0 ${units((1 - textSize) * dialIndexOffset * layout.dialScale)}`,
              }}
            />
          </span>
        </span>
        <span className="sr-only" id={description}>
          {["Small", "Medium", "Large"][textSize]} text
        </span>
        <span className="sr-only" aria-hidden="true">
          {["SM", "MD", "LG"][textSize]}
        </span>
      </button>
      <button
        aria-label="Increase text size (A+)"
        disabled={textSize === 2}
        onClick={() => onStepTextSize(1)}
      >
        A+
      </button>
    </div>
  );
}
