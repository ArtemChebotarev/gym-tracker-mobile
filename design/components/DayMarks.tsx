// DayMarks — a row of small squares, one per day of a week: trained, skipped, or still to come
// (Flow C's week tiles, 08.8, GT-230). The three looks are the overview grid's three (08.7,
// `mesoGridCellLook`) in miniature: a filled accent square, a crossed-out outline, a dashed one.
// Domain-agnostic: the caller decides which look each day gets.
//
// Decorative to a screen reader — the line of text beside it says the same in words.

import { StyleSheet, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import { BORDER_WIDTHS, COLORS, RADII, SIZES, SPACING } from '../tokens';

/** `done` — trained; `skip` — the user passed on it; `left` — not reached, or not yet. */
export type DayMarkLook = 'done' | 'skip' | 'left';

export type DayMarksProps = {
  marks: readonly DayMarkLook[];
};

// The outlines sit inside the square: a stroke is drawn across its edge, so the box is pulled in
// by half of it on every side.
const INSET = 1;
const DASH = '3 3';

export function DayMarks({ marks }: DayMarksProps) {
  return (
    <View
      style={styles.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {marks.map((look, index) => (
        <DayMark key={index} look={look} />
      ))}
    </View>
  );
}

function DayMark({ look }: { look: DayMarkLook }) {
  const size = SIZES['size/day-mark'];
  const radius = RADII['radius/small'];
  const stroke = BORDER_WIDTHS['border/emphasis'];
  const side = size - INSET - INSET;
  const far = size - INSET;
  return (
    <Svg width={size} height={size} testID={`day-mark-${look}`}>
      {look === 'done' && (
        <Rect x={0} y={0} width={size} height={size} rx={radius} fill={COLORS.accent} />
      )}
      {look === 'skip' && (
        <>
          <Rect
            x={INSET}
            y={INSET}
            width={side}
            height={side}
            rx={radius}
            fill="none"
            stroke={COLORS['text/secondary']}
            strokeWidth={stroke}
          />
          <Line
            x1={INSET}
            y1={far}
            x2={far}
            y2={INSET}
            stroke={COLORS['text/secondary']}
            strokeWidth={stroke}
          />
        </>
      )}
      {look === 'left' && (
        <Rect
          x={INSET}
          y={INSET}
          width={side}
          height={side}
          rx={radius}
          fill="none"
          stroke={COLORS['text/muted']}
          strokeWidth={stroke}
          strokeDasharray={DASH}
        />
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: SPACING['space/xs'],
  },
});
