"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import {
  autocompleteCommand,
  getCommandSuggestions,
  type CommandSuggestion,
} from "@/lib/console/commands";

export interface CommandPromptBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  disabled: boolean;
  isMobileLayout: boolean;
  onChange: (nextValue: string) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRunSuggestion: (command: string) => void;
  onAutocomplete: (completed: string) => void;
}

export function CommandPromptBar({
  inputRef,
  value,
  disabled,
  isMobileLayout,
  onChange,
  onKeyDown,
  onSubmit,
  onRunSuggestion,
  onAutocomplete,
}: CommandPromptBarProps) {
  const [caretPos, setCaretPos] = useState(0);
  const [hasSelection, setHasSelection] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const syncCaret = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    setCaretPos(start);
    setHasSelection(start !== end);
    setScrollLeft(el.scrollLeft || 0);
  }, [inputRef]);

  // Keep caret synced when value updates programmatically (Tab completion, history recall, clear).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) {
      setCaretPos(value.length);
      setHasSelection(false);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? start;
    setCaretPos(Math.min(start, value.length));
    setHasSelection(start !== end);
    setScrollLeft(el.scrollLeft || 0);
  }, [value, inputRef]);

  // Close command helper drawer when clicking outside the prompt region.
  useEffect(() => {
    if (!paletteOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setPaletteOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [paletteOpen]);

  const completed = useMemo(() => (value ? autocompleteCommand(value) : ""), [value]);
  const ghostSuffix = useMemo(() => {
    if (!value || !completed) return "";
    if (completed.toLowerCase().startsWith(value.toLowerCase()) && completed.length > value.length) {
      return completed.slice(value.length);
    }
    return "";
  }, [completed, value]);

  const suggestions = useMemo(
    () => getCommandSuggestions(value, value.trim() ? 4 : 8),
    [value],
  );

  const showSuggestions =
    !disabled && (paletteOpen || (isFocused && value.trim().length > 0 && suggestions.length > 0));

  const safeCaretPos = Math.max(0, Math.min(caretPos, value.length));
  const beforeCaret = value.slice(0, safeCaretPos);
  const afterCaret = value.slice(safeCaretPos);

  const handlePickSuggestion = (item: CommandSuggestion) => {
    setPaletteOpen(false);
    if (item.insertOnly) {
      onChange(item.command);
      requestAnimationFrame(() => {
        const el = inputRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(item.command.length, item.command.length);
          syncCaret();
        }
      });
      return;
    }
    onRunSuggestion(item.command);
  };

  const handleLocalKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && paletteOpen) {
      setPaletteOpen(false);
    }
    onKeyDown(event);
    requestAnimationFrame(syncCaret);
  };

  const handleLocalSubmit = (event: FormEvent<HTMLFormElement>) => {
    setPaletteOpen(false);
    onSubmit(event);
  };

  return (
    <div
      ref={wrapperRef}
      className="cli-bar-shell relative shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      {showSuggestions && suggestions.length > 0 ? (
        <div
          role="listbox"
          aria-label="Suggested commands"
          className="cli-suggestions"
        >
          <div className="cli-suggestions-head">
            <span>{value.trim() ? "MATCHING COMMANDS" : "QUICK COMMANDS — CLICK OR TYPE"}</span>
            <span className="cli-suggestions-keys">
              {value.trim() ? "Tab to complete · Enter to run" : "↑/↓ history · Esc menu"}
            </span>
          </div>
          <div className="cli-suggestions-grid">
            {suggestions.map((item) => (
              <div
                key={item.command}
                role="option"
                aria-selected={false}
                tabIndex={0}
                onMouseDown={(e) => {
                  // Prevent input blur before click triggers.
                  e.preventDefault();
                }}
                onClick={() => handlePickSuggestion(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handlePickSuggestion(item);
                  }
                }}
                className="cli-suggestion-item"
              >
                <span className="cli-suggestion-cmd">{item.command.trim()}</span>
                <span className="cli-suggestion-desc">{item.description}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <form
        onSubmit={handleLocalSubmit}
        className="prompt flex items-center"
        data-focused={isFocused}
      >
        <label htmlFor="console-command-input" className="cli-prefix shrink-0">
          <span className="cli-prefix-dot" aria-hidden="true" />
          <span className="cli-prefix-host">default</span>
          <span className="cli-prefix-sigil" aria-hidden="true">
            ❯
          </span>
        </label>

        <div className="input-slot">
          <div
            aria-hidden="true"
            className="cli-mirror"
            style={{ transform: `translateX(${-scrollLeft}px)` }}
          >
            <span className="cli-mirror-text">{beforeCaret}</span>
            {!hasSelection ? (
              <span className="cli-caret-anchor">
                <span
                  className="cli-caret"
                  data-focused={isFocused}
                  data-empty={value.length === 0}
                />
              </span>
            ) : null}
            {afterCaret ? <span className="cli-mirror-text">{afterCaret}</span> : null}
            {ghostSuffix && safeCaretPos === value.length ? (
              <span className="cli-ghost">{ghostSuffix}</span>
            ) : null}
          </div>

          <input
            id="console-command-input"
            ref={inputRef}
            type="text"
            value={value}
            disabled={disabled}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Command prompt"
            placeholder={
              isMobileLayout
                ? 'Command...'
                : 'Type a command (help, about, portfolios)...'
            }
            onFocus={() => {
              setIsFocused(true);
              syncCaret();
            }}
            onBlur={() => {
              setIsFocused(false);
            }}
            onChange={(e) => {
              onChange(e.target.value);
              const nextPos = e.target.selectionStart ?? e.target.value.length;
              setCaretPos(nextPos);
              setHasSelection(false);
              setScrollLeft(e.target.scrollLeft || 0);
            }}
            onKeyDown={handleLocalKeyDown}
            onKeyUp={syncCaret}
            onClick={syncCaret}
            onSelect={syncCaret}
            onScroll={syncCaret}
            className="cli-input w-full bg-transparent text-[var(--crt-heading)] focus:outline-none"
          />
        </div>

        <div className="cli-actions flex shrink-0 items-center gap-1.5">
          {ghostSuffix ? (
            <button
              type="button"
              aria-label="Autocomplete command"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onAutocomplete(completed);
                requestAnimationFrame(() => {
                  const el = inputRef.current;
                  if (el) {
                    el.focus();
                    el.setSelectionRange(completed.length, completed.length);
                    syncCaret();
                  }
                });
              }}
              className="cli-tab-chip"
            >
              Tab ↹
            </button>
          ) : null}

          <button
            type="button"
            aria-label="Toggle command suggestions"
            aria-expanded={paletteOpen}
            disabled={disabled}
            onClick={() => setPaletteOpen((open) => !open)}
            className="cli-guide-btn"
            data-open={paletteOpen}
          >
            <span aria-hidden="true">⌘</span>
            <span className="cli-guide-label">Commands</span>
          </button>
        </div>
      </form>
    </div>
  );
}
