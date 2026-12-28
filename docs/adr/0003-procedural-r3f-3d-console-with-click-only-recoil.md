# Procedural Three.js (R3F) 3D Console with click-only Chassis Recoil

We will render the **Console** chassis and physical hardware modules (**Power Switch**, hinged glass **Safety Cover**, cycling red **Alert Beacon**, **Navigation Keypad**, **Social Deck**, **Text-Size Wheel**, and **Thermal Printer** with **CV Receipt**) as a procedural Three.js / React Three Fiber 3D scene rather than CSS-only 3D. **Chassis Recoil** triggers strictly on button/key clicks and physical keypresses—tilting the **Console** toward the point of actuation and springing back—with no continuous mouse-hover parallax tilt.

Validated via throwaway prototype on branch `prototype/console-3d` (commit `07a1b89`).

## Considered Options

- **Tactile CSS 3D + SVG grain (`Variant A`)**: rejected after browser review—simulated lighting and depth fell short of the tactile industrial hardware feel in the design references.
- **Blender `.glb` static asset**: rejected due to maintaining separate Desktop (landscape) and Mobile (portrait) hardware layouts and heavy asset payloads.

## Consequences

- Three.js / R3F runs client-side; the **CRT Screen** remains real semantic DOM beneath the CRT glass overlay (ADR-0002) so static HTML, text selection, accessibility, and SEO stay intact.
- Production implementation must invest in bespoke 3D craft and physics for the **Thermal Printer** receipt curl/drop, **Power Switch** + **Safety Cover** + **Alert Beacon** light sweep, **Text-Size Wheel** knob geometry/detents, and the rocket-launch **Boot Sequence** beyond the rough prototype pass.
