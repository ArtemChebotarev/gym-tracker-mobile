// Design tokens — the only source of colors, typography, radii, spacing, sizes, border widths,
// opacities and shadows in the app (08.0 · Design SDK: "Ни один экран не задаёт цвет, размер или
// радиус самостоятельно"). Nothing that renders UI holds one of these values itself — not even as
// a local constant; `design/no-hardcoded-design-values` enforces it (task 100). If no token fits,
// add one here (and to 08.0) rather than a number at the call site, so a change to the scale is a
// change to this file only.
// Dark theme only — no abstraction over light/dark pairs, see "Тёмная тема единственная".
// Muscle-group family colors live in design/muscleFamily.ts, not here (see 057).

export const COLORS = {
  'surface/page': '#0E0F11',
  'surface/raised': '#141619',
  'surface/sheet': '#17191C',
  'surface/card': '#1A1C1F',
  'surface/control-active': '#2C3036',
  /**
   * A Popover's plate (08.7.1). Sits *above* a card rather than under it, so it is lighter than
   * `surface/card` — on `surface/sheet`, as 08.7.1 first had it, a plate floating over a card was
   * darker than the card and the two read as one block (Artem's review on the device).
   */
  'surface/popover': '#262A30',
  /**
   * A box inside a Popover's plate (`PlateBox`, 08.11): a tone darker than `surface/popover`, so the
   * warm-up reads as set into the plate, with `border/plate-box` round it.
   */
  'surface/plate-box': '#1F2227',

  'border/default': '#2A2D31',
  'border/divider': '#1E2125',
  'border/divider-subtle': '#232629',
  /** The outline of a `PlateBox` on a Popover's plate (08.11). */
  'border/plate-box': '#3A3F46',

  // The frame of a day still to do, in the mesocycle overview (08.7, task 107). The sheet's own
  // `border/*` greys sit at ~1.3:1 against `surface/sheet`, so a cell drawn in them was invisible
  // on a phone; this one clears WCAG 1.4.11's 3:1 for meaningful graphics at 3.5:1.
  'border/cell-quiet': '#6B7076',

  'text/primary': '#F5F5F4',
  'text/secondary': '#C9CDD2',
  'text/muted': '#8A9099',
  'text/faint': '#6B7076',
  'text/disabled': '#5A5F65',

  accent: '#CDFF57',
  'accent/on': '#232B0A',
  'accent/bg': '#232B0A',
  'accent/border': '#4A5A20',

  /**
   * The orange of the HB mark's crossbars (08.1 · Branding). Not a general UI colour — the SDK
   * keeps one accent per screen. Besides the wordmark it marks two things only: time that is running
   * — a timer's progress ring (10.1 FR-5, FR-6) — and the action that starts a timer, the text and
   * icon of CardTimerAction (FR-14, GT-206). Nothing else, and never chips.
   */
  'brand/orange': '#FF5B23',
  /** The unfilled part of a timer's progress ring — the TimerCapsule (10.1 FR-5, GT-85). */
  'timer/track': '#3A3F46',

  danger: '#E2574C',
  'danger/border': '#5C2320',
  /**
   * A filled destructive block — the `Delete` revealed by swiping a row (08.3, task 117). The one
   * place danger is a fill rather than text and a contour (Artem's call): a swipe action *is* the
   * coloured block, and iOS has no other reading of it. Darker than `danger` so the 12pt label on
   * it clears 4.5:1 (4.8:1 against `danger/on`); `danger` itself gives only 3.4:1.
   */
  'danger/fill': '#C43C31',
  /** Text and icons on `danger/fill`. */
  'danger/on': '#F5F5F4',

  /**
   * The floating tab bar's glass (08.0, "Таб-бар", task 151): the tint laid over the blur so the
   * bar stays legible over a list scrolling under it, the highlight on its edge, and the lighter
   * capsule that marks the active tab.
   */
  'glass/fill': 'rgba(20, 22, 25, 0.4)',
  'glass/edge': 'rgba(255, 255, 255, 0.12)',
  'glass/active': 'rgba(255, 255, 255, 0.1)',

  /** The dimmed backdrop behind a bottom sheet, and behind a Popover. */
  'overlay/scrim': 'rgba(0, 0, 0, 0.5)',
  /** Drop shadow under a lifted (dragged) row. */
  shadow: '#000000',
} as const;

export type ColorToken = keyof typeof COLORS;

export type TypographyValue = {
  fontSize: number;
  fontWeight: '400' | '500';
  letterSpacing?: number;
  textTransform?: 'uppercase';
};

// The scale follows iOS HIG Dynamic Type at its default "Large" size (task 101): body text and
// row titles 17 (Body), secondary lines 15 (Subheadline), labels 13 (Footnote), captions 12
// (Caption 1) — nothing under 12. The first scale was measured off the web mockups and read small
// on a real iPhone. Dynamic Type still scales all of it (`allowFontScaling` is on by default).
//
// letter-spacing and the uppercase transform apply only to `type/label` — the single place
// in the app with a capitalized section header, see "Заголовок секции" in 08.0. React Native's
// letterSpacing is in points, not em: 0.5 is 08.0's 0.04em at 13.
export const TYPOGRAPHY = {
  'type/screen-title': { fontSize: 28, fontWeight: '500' },
  'type/entity-title': { fontSize: 24, fontWeight: '500' },
  'type/sheet-title': { fontSize: 22, fontWeight: '500' },
  'type/card-title': { fontSize: 17, fontWeight: '500' },
  'type/row-title': { fontSize: 17, fontWeight: '400' },
  'type/body': { fontSize: 17, fontWeight: '400' },
  'type/value': { fontSize: 20, fontWeight: '400' },
  'type/meta': { fontSize: 15, fontWeight: '400' },
  /** A short line under a value that already carries the weight — the TimerCapsule's caption (iOS Footnote). */
  'type/footnote': { fontSize: 13, fontWeight: '400' },
  'type/set-value': { fontSize: 20, fontWeight: '400' },
  'type/label': {
    fontSize: 13,
    fontWeight: '400',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  'type/caption': { fontSize: 12, fontWeight: '400' },
  /**
   * The time left on the interval timer's screen, in its dial (10.1 FR-6; canvas 2.x), at the
   * dial's full `size/timer-dial`. A dial drawn smaller to fit the screen scales it down with it
   * (GT-263).
   */
  'type/timer-clock': { fontSize: 92, fontWeight: '400' },
  /** The time left on the interval timer's Live Activity, on the lock screen (canvas 2.6, GT-99). */
  'type/activity-clock': { fontSize: 40, fontWeight: '400' },
} as const satisfies Record<string, TypographyValue>;

export type TypographyToken = keyof typeof TYPOGRAPHY;

// Fixed line heights, for text whose rendered height something else has to match exactly.
export const LINE_HEIGHTS = {
  /** The wizard footer hint — its placeholder reserves the same height on steps without one. */
  'line-height/hint': 16,
  /** A caption line whose height has to be reserved — RangeTrack's value labels, each of which
   * is positioned over the row rather than flowing in it (08.7.1). */
  'line-height/caption': 16,
  /** A plate's or a coachmark's title (17, 08.11) — a step more air than the font's own. */
  'line-height/title': 22,
  /** The text under it (15). */
  'line-height/text': 21,
} as const;

export type LineHeightToken = keyof typeof LINE_HEIGHTS;

export const RADII = {
  /**
   * Fully rounded ends on a block whose height is only known at layout time — a swipe action's
   * capsule is as tall as the row it sits behind, and a row is as tall as its content made it.
   * Larger than any such block ever gets: the platform clamps a radius to half the box it is on,
   * so the ends come out round whatever the height turns out to be. A block of a *known* height
   * takes `roundedBar`/`capsule` from design/shapes.ts instead, which derives the radius from it.
   */
  'radius/capsule': 999,
  'radius/pill': 20,
  'radius/sheet': 18,
  'radius/control': 12,
  'radius/field': 10,
  'radius/segment-inner': 8,
  'radius/small': 4,
  'radius/progress': 2,
  /** The softened corner of a coachmark bubble's arrow (08.11). */
  'radius/arrow': 2,
} as const;

export type RadiusToken = keyof typeof RADII;

export const SPACING = {
  'space/screen': 16,
  'space/sheet': 20,
  'space/section': 24,
  'space/gap-tight': 8,
  'space/gap': 10,
  'space/row': 12,

  // A small step scale for the gaps the semantic tokens above don't name.
  /** How far an icon beside text drops to meet the middle of the text (CardTimerAction, GT-206). */
  'space/icon-drop': 1,
  'space/xxs': 2,
  'space/chip-y': 4,
  /** Set row: above and below its 44pt fields — kept tight, the fields already carry the height. */
  'space/set-row-y': 6,
  /** A ListRow's tags (GT-217): between two of them, and between the row's subtitle and them. */
  'space/tag-gap': 6,
  'space/xs': 4,
  'space/dots': 6,
  'space/md': 14,
  'space/action-row-y': 14,
  'space/button': 15,
  'space/pill-x': 18,
  'space/xl': 24,
  /** Inside a Dialog's card, all round: the card is the room around its message, so it is given more of it than a sheet (08.11). */
  /** Either side of the label in a coachmark's `Next` / `Got it` button (08.11). */
  'space/coachmark-button': 22,
  'space/dialog': 32,
  /** Above and below a Dialog's content: a little more than at its sides, so the card reads as taller than it is wide-padded (08.11). */
  'space/dialog-y': 40,
  /**
   * How far above the geometric centre an EmptyState sits: the eye reads the middle of a screen
   * higher than the middle of the room it is measured in, and a tall icon over light text pulls
   * the mass down (08.0.1).
   */
  'space/empty-lift': 48,
} as const;

export type SpacingToken = keyof typeof SPACING;

// Rendered icon sizes — 08.0 · Design SDK, "Иконки": "Размер в таб-баре — 24, в IconButton — 20".
// Every icon in design/icons/ is drawn on the same 24×24 grid and scaled to one of these.
// The smaller ones size inline marks and text glyphs used as icons (✕, ›, ⋮⋮, +).
export const ICON_SIZES = {
  'icon/tab': 24,
  /** The icon inside an EmptyState's circle — large, so the state reads as a place, not a caption (08.0.1). */
  'icon/empty': 48,
  'icon/button': 20,
  'icon/chevron': 22,
  'icon/small': 18,
  'icon/inline': 17,
  'icon/glyph': 16,
  /**
   * A mark inside a `type/caption` chip — the type chip under the Exercise screen's title (canvas 4.6).
   * No taller than the caption's line, so the chip stays the height of the chips beside it.
   */
  'icon/chip': 14,
} as const;

export type IconSizeToken = keyof typeof ICON_SIZES;

/** Stroke width of every icon's outline, on its 24×24 grid (08.0, "Иконки"). */
export const ICON_STROKE_WIDTH = 1.8;

export const BORDER_WIDTHS = {
  /** Outlines of fields, chips, cards, list and card dividers. */
  'border/default': 1,
  /**
   * The line under a link that must not outshout its own text — a workout card's exercise name
   * (GT-178). The text's native underline is as thick as its font makes it; this one is drawn.
   */
  'border/hairline': 0.5,
  /** The accent outline marking the open cell of the mesocycle overview grid (08.7, task 127). */
  'border/emphasis': 2,
  /** A timer's progress ring, track and arc alike (TimerCapsule, 10.1 FR-5). */
  'border/timer-ring': 3,
  /** The interval timer screen's dial, track and arc alike (10.1 FR-6; canvas 2.x). */
  'border/timer-dial': 12,
} as const;

export type BorderWidthToken = keyof typeof BORDER_WIDTHS;

export const OPACITY = {
  /** A control while it's pressed. */
  'opacity/pressed': 0.7,
  /** A disabled control, a skipped exercise card. */
  'opacity/dimmed': 0.5,
  /** Laid out but not yet shown — a RangeTrack label until it has been measured and placed. */
  'opacity/hidden': 0,
  /**
   * The weekly sets card of 08.9 (task 129): a cell's fill is its group's category color at an
   * opacity between these two — the fewest sets in the card at the floor, the most at the ceiling.
   */
  'opacity/volume-min': 0.12,
  'opacity/volume-max': 0.62,
} as const;

export type OpacityToken = keyof typeof OPACITY;

// Component dimensions — fixed widths, heights and diameters of controls and marks.
export const SIZES = {
  /**
   * The smallest touch area of anything tappable (iOS HIG: 44×44pt). A control drawn smaller
   * reaches it through `hitSlop` — `tapTargetSlop` in design/shapes.ts.
   */
  'size/tap-target': 44,
  /**
   * The box of the official YouTube icon on the Exercise screen's how-to card (task 153). The PNG
   * carries its own clear space, so the visible mark is ~65% of this wide and ~45% tall: 52 gives a
   * mark 24pt tall, above the 20pt minimum YouTube's brand rules set for digital use.
   */
  'size/brand-mark': 52,
  /** The floating tab bar's height, padding included (08.0, "Таб-бар", task 151). */
  'size/tabbar': 64,
  /**
   * The floating timer capsule over the tab bar — rest between sets and a minimised interval
   * timer (TimerCapsule, 10.1 FR-5/FR-6, GT-85): its height, and the progress ring inside it.
   */
  'size/timer-capsule': 60,
  'size/timer-ring': 40,
  /**
   * The interval timer's full screen (10.1 FR-6; canvas 2.x, GT-96): the dial with the time in
   * it, the round control under it (Pause / Resume), and one bar per round across the top. The
   * dial is as large as the room between the phase and the controls lets it be, up to this
   * (GT-263) — on a small iPhone the width or the height holds it smaller.
   */
  'size/timer-dial': 360,
  'size/timer-button': 72,
  'size/round-segment': 4,
  /**
   * The time on the interval timer's Live Activity: a fixed width, right-aligned, wide enough for
   * `10:00` in `type/activity-clock` (canvas 2.6, GT-99). A live timer takes all the width it may
   * need and plain text only its own, so without it the layout jumped between running and paused.
   */
  'size/activity-clock': 120,
  /**
   * The bar on the interval timer's Live Activity, running or paused. Fixed: the running bar (a
   * system timer) stood 6 pt taller than the paused one, and the activity sprang between the two
   * heights on every Pause and Resume (measured frame by frame on the simulator, GT-99).
   */
  'size/activity-bar': 4,
  /** The app's icon on the interval timer's Live Activity (canvas 2.6, GT-99). */
  'size/activity-icon': 28,
  /** How hard the tab bar's glass blurs what scrolls under it (expo-blur `intensity`, 1–100). */
  'size/glass-blur': 40,
  /** Muscle-group dot in chips, section headers and filter options. */
  'size/dot': 8,
  /** The larger group dot of the mesocycle editor and the mesocycle list's week dots. */
  'size/dot-large': 10,
  /** ListRow's multi-select checkbox. */
  'size/checkbox': 24,
  /** A small round mark: the workout's completed check, the editor's add-exercise "+". */
  'size/badge': 28,
  /**
   * A round mark as tall as a line of its text: the step number's circle in a compact PlateRow, so
   * the rows pitch like a legend's (08.11); the workout's completed check on the subtitle line (08.7).
   */
  'size/badge-compact': 20,
  /** Stepper's inline round buttons; the editor's drag handle. */
  'size/control-inline': 32,
  /**
   * The width a StepperRow gives its value, so the `−` / `+` buttons of rows with `3`, `2:00` and
   * `0:05` stand in two straight columns instead of following the width of the text.
   */
  'size/stepper-value': 64,
  /** TimePickerSheet: the height of the wheels, and the width of each of the two columns. */
  'size/time-wheel-height': 200,
  'size/time-wheel-column': 90,
  /** TimePickerSheet's fallback wheel: one row of a column (the native wheel sizes its own). */
  'size/time-wheel-row': 36,
  /** The padding above the first and below the last row, so either can reach the middle. */
  'size/time-wheel-inset': 82,
  /** A StepperRow's height — the same with a caption under the label as without one. */
  'size/stepper-row': 58,
  /** A compact Badge — a ListRow's tag (GT-217): a small pill under the row's subtitle. */
  'size/tag': 22,
  /** A chip's minimum height — Chip, the filter chips, the editor's day tabs. */
  'size/chip': 36,
  /** ListRow's action pill (Start, Copy) — drawn smaller, 44pt to the touch. */
  'size/pill': 32,
  /** Round IconButton and Stepper buttons (08.0: "Размер 36", tap area 44). */
  'size/icon-button': 36,
  /**
   * OptionCard's height — one for every card, so a list of them does not change size with what
   * each says: room for the title and two lines of explanation, which is the most a card holds.
   */
  'size/option-card': 92,
  /** OptionCard: the round icon well on its left (canvas 4.1, "New exercise · pick type"). */
  'size/option-icon': 36,
  /** OptionCard: the radio ring on its right, and the dot inside it when selected. */
  'size/radio': 22,
  'size/radio-dot': 12,
  /**
   * DayMarks: one small square per workout of a week — Flow C's week tiles (08.8, GT-230).
   */
  'size/day-mark': 18,
  /** Set row: the target indicator column. */
  'size/indicator-column': 24,
  /** Template preview row: the slot's number column (08.10, `1 • Chest`). */
  'size/order-column': 16,
  /** Set row: the Log checkbox — drawn at 32, 44pt to the touch (`tapTargetSlop`). */
  'size/log-box': 32,
  /** Set row: the Log column — as wide as the checkbox's tap target. */
  'size/log-column': 44,
  /** Set row fields and mesocycle overview cells. */
  'size/cell': 44,
  /** Mesocycle overview: the week label column. */
  'size/week-column': 64,
  /** Mesocycle detail, weekly sets card: the muscle-group column — wide enough for `Hamstrings`. */
  'size/group-column': 96,
  /** Mesocycle detail, weekly sets card: a week cell's height (08.9, task 129). */
  'size/volume-cell': 28,
  /**
   * One capsule revealed by swiping a row (`SwipeableRow`, 08.3). Wide enough for a 20pt icon over
   * a short one-word label and, at 64, still past the 44pt tap target in the one direction a swipe
   * action can't grow — its height is the row's, less the inset that makes it a capsule. It is
   * also the width of the leading capsule's own icon-and-label block, which stays that wide
   * whatever the capsule around it has stretched to.
   */
  'size/swipe-action': 64,
  /** Mesocycle editor: an exercise row's fixed height (the drag maths divide by it). */
  'size/exercise-row': 68,
  /** Mesocycle editor: the Sets column — Stepper's inline width. */
  'size/sets-column': 104,
  /**
   * Mesocycle editor: the value of the inline sets stepper, fixed so the stepper is exactly
   * `size/sets-column` wide (two `size/control-inline` buttons, two `space/gap-tight` gaps, this),
   * whatever the digit.
   */
  'size/sets-value': 24,
  /** Bottom sheet grabber. */
  'size/grabber-width': 36,
  'size/grabber-height': 5,
  /** ProgressBar and the wizard header's step segments. */
  'size/progress': 4,
  /** Dropdown's open option panel. */
  'size/dropdown-panel': 240,
  /** New/Edit exercise form: room for its fields plus one open Dropdown panel. */
  'size/form-fields': 480,
  /** Tallest a bottom sheet gets (and the height of a fixed-height one). */
  'size/sheet-max': '80%',
  /** A Dialog's card at most: the window inside its safe area, so a long one scrolls inside (GT-220). */
  'size/dialog-max': '100%',
  /** Popover's arrow to its anchor — a square of this side, turned 45°. */
  'size/popover-arrow': 12,
  /** A coachmark bubble's arrow — bigger and rounder than a Popover's, so it reads at a glance (08.11). */
  'size/coachmark-arrow': 14,
  /** The bar of track beside a RangeTrack legend line, showing which span it names (08.7.1). */
  'size/legend-swatch': 24,
  /**
   * A round button drawn around a glyph rather than a full icon — the weight-swap ⓘ beside the
   * Reps column header (08.7.1). Drawn at 24, 44pt to the touch through `tapTargetSlop`.
   */
  'size/glyph-button': 24,
  /**
   * A Dialog's card (08.11): wide enough for 316 of content inside `space/dialog` padding, and
   * still clear of both edges of a phone — a narrower one squeezes it (the card shrinks).
   */
  'size/dialog': 380,
  /** How wide a Dialog's title may run, so a long one wraps to two lines instead of touching the edges (08.11). */
  'size/dialog-title': 260,
  /** The Hyperbro wordmark's drawn width in the Welcome dialog (08.11); its height follows the artwork. */
  'size/wordmark': 280,
  /**
   * The wordmark at most: its container's width, so a phone narrower than the dialog (a 360dp
   * Android leaves 264 for content) shrinks the word instead of pushing it into the card's padding.
   */
  'size/wordmark-max': '100%',
  /** The fact chip of the deload popup: one width for `Half weight`, `Fewer sets` and `8 RIR` (08.11). */
  'size/fact-chip': 96,
  /** The word chip of a plate's list: one width for `Work` and `Rest` (08.11, "Finding your time"). */
  'size/plate-chip': 56,
  /** A row of the Finish popup's list (GT-220): a name, today's best and next week's change. */
  'size/finish-row': 36,
  /**
   * The Finish popup's list at its tallest: seven rows (`size/finish-row`) and the `space/xs` above
   * and below them. An eighth and later row scrolls inside (Artem, 04.11.2026).
   */
  'size/finish-list-max': 7 * 36 + 2 * 4,
  /** The Finish popup's right column — one width for `+1 rep`, `Go heavier`, `−5 s rest` (GT-220). */
  'size/finish-delta': 76,
  /** The circle behind an EmptyState's icon (08.0.1). */
  'size/empty-icon': 112,
} as const;

export type SizeToken = keyof typeof SIZES;

export const SHADOWS = {
  /** A row lifted off the list while it's dragged. */
  'shadow/lifted': {
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  /**
   * A plate floating over the screen — a Popover (08.7.1). Deeper and offset downwards, so the
   * plate reads as being above what it covers rather than printed on it.
   */
  'shadow/overlay': {
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  /** The floating tab bar: a soft lift off the screen, lighter than a Popover's. */
  'shadow/tabbar': {
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
} as const;

export type ShadowToken = keyof typeof SHADOWS;
