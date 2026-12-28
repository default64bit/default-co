# Semantic DOM terminal beneath a WebGL2 CRT glass overlay

We render the **CRT Screen** content as real semantic HTML/DOM beneath a `pointer-events: none` WebGL2/GLSL glass-and-CRT shader overlay (scanlines, glass specular glare, phosphor glow, vignette, film grain, and power-collapse beam), with a CSS fallback for reduced-motion or WebGL-unavailable environments. This preserves crawlable SEO text, native text selection, clickable links, sharp retina typography, and keyboard/screen-reader accessibility without forfeiting a genuine fragment-shader glass look.

## Considered Options

- **Full WebGL texture-rendered CRT screen**: captures terminal output onto a WebGL plane for true curved UV barrel distortion on text itself. Rejected for v1 due to accessibility, text-selection, crispness, and SEO trade-offs—kept explicitly as a reopen trigger if the overlay aesthetic falls short of the visual bar.
