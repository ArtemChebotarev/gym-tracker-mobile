// Dropdown — see 08.0 · Design SDK, "Компоненты": closed / open / selected states for choosing
// one value from a long list (08.0: "Для одиночного выбора из длинного списка"). The option list
// floats over the screen directly under the trigger — or over it, when the trigger is low enough
// that a list below would run off the window — instead of opening in the flow and pushing the
// rest of the form down. It is presented through <Modal> (a transparent one, no dimming) so that
// it is above everything else in the window whatever its siblings' stacking is, and so that a tap
// outside closes it; the same measure-then-place approach Popover uses (`measureInWindow`).
// Under Jest `measureInWindow` answers nothing; the list then opens centred rather than not at
// all. The trigger's label/box/error chrome comes from fieldStyles.ts, shared with TextField, so
// the two form fields stay visually identical.
//
// The option list is capped at `size/dropdown-panel` and scrolls internally past that — a
// 12-option list (every muscle group) shown in full would cover the screen.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { AnchorRect } from '../popoverLayout';
import { BORDER_WIDTHS, COLORS, OPACITY, RADII, SHADOWS, SIZES, SPACING, TYPOGRAPHY } from '../tokens';
import { circle } from '../shapes';
import { fieldStyles } from './fieldStyles';

// Every mounted Dropdown, so that a tap that closes one on another's trigger opens that one in the
// same gesture ("an open dropdown closes when a second opens"). The open list is a <Modal> whose
// backdrop takes the tap, and a Modal blocks the field underneath — without this, switching from
// one dropdown to the next would take a tap to close and another to open.
type DropdownHandle = {
  /** Reports the trigger's rectangle in the window, if it can be measured. */
  measure: (done: (rect: AnchorRect) => void) => void;
  /** `instant`: appear without the fade — the one that was open has just left without one. */
  open: (instant: boolean) => void;
};

const mountedDropdowns = new Set<DropdownHandle>();

function openDropdownAt(point: { x: number; y: number }, except: DropdownHandle) {
  mountedDropdowns.forEach((handle) => {
    if (handle === except) {
      return;
    }
    handle.measure((rect) => {
      const inside =
        point.x >= rect.x &&
        point.x <= rect.x + rect.width &&
        point.y >= rect.y &&
        point.y <= rect.y + rect.height;
      if (inside) {
        handle.open(true);
      }
    });
  });
}

export type DropdownOption = {
  value: string;
  label: string;
  /** Leading color dot, e.g. a muscle group's family color (03-new-exercise.html). Omit for a
   * plain option row. */
  dotColor?: string;
};

export type DropdownProps = {
  label: string;
  options: readonly DropdownOption[];
  value: string | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
};

export function Dropdown({ label, options, value, onChange, placeholder, error }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Whether the list appears and leaves without the fade. A fade is for opening from nothing and
  // dismissing; choosing an option, or switching to another dropdown, is one gesture, and two
  // fades back to back (the next Modal cannot present until the last has left) read as slow.
  const [isInstant, setIsInstant] = useState(false);
  const [anchor, setAnchor] = useState<AnchorRect | null>(null);
  const triggerRef = useRef<View>(null);
  const window = useWindowDimensions();
  const hasError = error !== undefined;
  const selectedOption = options.find((option) => option.value === value);

  // Reads only the trigger's ref and state setters, so it is the same function on every render.
  const open = useCallback((instant: boolean) => {
    triggerRef.current?.measureInWindow((x, y, width, height) =>
      setAnchor({ x, y, width, height }),
    );
    setIsInstant(instant);
    setIsOpen(true);
  }, []);

  // Registered for the dropdown's whole life, so a tap that lands on another dropdown's backdrop
  // can open this one (see `mountedDropdowns`).
  const handleRef = useRef<DropdownHandle | null>(null);
  useEffect(() => {
    const handle: DropdownHandle = {
      measure: (done) =>
        triggerRef.current?.measureInWindow((x, y, width, height) =>
          done({ x, y, width, height }),
        ),
      open,
    };
    handleRef.current = handle;
    mountedDropdowns.add(handle);
    return () => {
      mountedDropdowns.delete(handle);
    };
  }, [open]);

  function handleBackdropPress(event: GestureResponderEvent) {
    setIsInstant(true);
    setIsOpen(false);
    if (handleRef.current !== null) {
      openDropdownAt(
        { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY },
        handleRef.current,
      );
    }
  }

  // Under the trigger — over it when the window has less room below than above, so a field low on
  // the screen opens upward instead of running off the bottom.
  let placement: { left: number; width: number; top?: number; bottom?: number } | null = null;
  if (anchor !== null) {
    const below = window.height - (anchor.y + anchor.height);
    const opensUp = below < SIZES['size/dropdown-panel'] && anchor.y > below;
    placement = opensUp
      ? { left: anchor.x, width: anchor.width, bottom: window.height - anchor.y + SPACING['space/gap-tight'] }
      : { left: anchor.x, width: anchor.width, top: anchor.y + anchor.height + SPACING['space/gap-tight'] };
  }

  return (
    <View>
      <Text style={fieldStyles.label}>{label}</Text>
      <Pressable
        ref={triggerRef}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => open(false)}
        style={[fieldStyles.box, hasError && fieldStyles.boxError, styles.trigger]}
      >
        <TriggerContent option={selectedOption} placeholder={placeholder} isOpen={isOpen} />
      </Pressable>
      {hasError && <Text style={fieldStyles.error}>{error}</Text>}

      <Modal
        visible={isOpen}
        transparent
        animationType={isInstant ? 'none' : 'fade'}
        onRequestClose={() => {
          setIsInstant(false);
          setIsOpen(false);
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={styles.backdrop}
          onPress={handleBackdropPress}
        />
        {/* The field stays lit above the dimmed screen, so the list reads as coming out of it. A
            picture only: a tap on it lands on the backdrop and closes the list. */}
        {anchor !== null && (
          <View
            pointerEvents="none"
            style={[
              fieldStyles.box,
              hasError && fieldStyles.boxError,
              styles.trigger,
              styles.litTrigger,
              { left: anchor.x, top: anchor.y, width: anchor.width, height: anchor.height },
            ]}
          >
            <TriggerContent option={selectedOption} placeholder={placeholder} isOpen />
          </View>
        )}
        <View
          pointerEvents="box-none"
          style={placement === null ? styles.centered : styles.anchored}
        >
          <ScrollView
            style={[styles.panel, placement ?? styles.panelCentered]}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onChange(option.value);
                    setIsInstant(true);
                    setIsOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    selected && styles.optionSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  {option.dotColor !== undefined && (
                    <View style={[styles.dot, { backgroundColor: option.dotColor }]} />
                  )}
                  <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
                    {option.label}
                  </Text>
                  {selected && <Text style={styles.check}>✓</Text>}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

/** What the field shows: the chosen option — its dot, its label — or the placeholder, and the chevron. */
function TriggerContent({
  option,
  placeholder,
  isOpen,
}: {
  option: DropdownOption | undefined;
  placeholder: string | undefined;
  isOpen: boolean;
}) {
  return (
    <>
      <View style={styles.triggerValue}>
        {option?.dotColor !== undefined && (
          <View style={[styles.dot, { backgroundColor: option.dotColor }]} />
        )}
        <Text style={option !== undefined ? styles.value : styles.placeholder}>
          {option?.label ?? placeholder ?? ''}
        </Text>
      </View>
      <Text style={styles.chevron}>{isOpen ? '︿' : '﹀'}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  triggerValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING['space/gap-tight'],
  },
  value: {
    fontSize: TYPOGRAPHY['type/body'].fontSize,
    color: COLORS['text/primary'],
  },
  placeholder: {
    fontSize: TYPOGRAPHY['type/body'].fontSize,
    color: COLORS['text/faint'],
  },
  chevron: {
    fontSize: TYPOGRAPHY['type/caption'].fontSize,
    color: COLORS['text/faint'],
  },
  // The screen under an open list is dimmed, the way it is under a sheet: a list floating over
  // cards on an undimmed screen ran into a selected card under it (Flow C's week tiles, Artem,
  // 30.11.2026, GT-230).
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS['overlay/scrim'],
  },
  litTrigger: {
    position: 'absolute',
  },
  // The list is placed by `top`/`bottom`/`left`/`width` from the measured trigger; this wrapper
  // only has to let the touches outside it through to the backdrop.
  anchored: {
    ...StyleSheet.absoluteFill,
  },
  centered: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    paddingHorizontal: SPACING['space/screen'],
  },
  panelCentered: {
    position: 'relative',
  },
  panel: {
    position: 'absolute',
    // Roughly 4.5 option rows tall — enough to preview the list without letting it dominate the
    // screen. The half-row is deliberate: a visibly cut-off row is a stronger "there's more,
    // scroll" affordance than a clean break at a whole row boundary.
    maxHeight: SIZES['size/dropdown-panel'],
    // A plate floating over the dimmed screen, like a Popover's: lighter than a card, lifted by its
    // shadow (GT-230).
    backgroundColor: COLORS['surface/popover'],
    borderWidth: BORDER_WIDTHS['border/default'],
    borderColor: COLORS['border/default'],
    borderRadius: RADII['radius/field'],
    ...SHADOWS['shadow/overlay'],
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING['space/gap-tight'],
    paddingHorizontal: SPACING['space/gap'],
    paddingVertical: SPACING['space/row'],
  },
  optionSelected: {
    backgroundColor: COLORS['surface/control-active'],
  },
  optionLabel: {
    fontSize: TYPOGRAPHY['type/body'].fontSize,
    color: COLORS['text/secondary'],
    flex: 1,
  },
  optionLabelSelected: {
    color: COLORS['text/primary'],
  },
  check: {
    fontSize: TYPOGRAPHY['type/body'].fontSize,
    color: COLORS.accent,
  },
  dot: {
    ...circle(SIZES['size/dot-large']),
  },
  pressed: {
    opacity: OPACITY['opacity/pressed'],
  },
});
