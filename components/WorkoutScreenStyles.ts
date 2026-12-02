// Styles behind components/WorkoutScreen.tsx — see the code-style skill.

import { StyleSheet } from 'react-native';

import { COLORS, SIZES, SPACING, TYPOGRAPHY } from '@design/tokens';
import { circle } from '@design/shapes';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS['surface/page'],
  },
  status: {
    fontSize: TYPOGRAPHY['type/body'].fontSize,
    color: COLORS['text/faint'],
  },
  completedCheck: {
    // A small round accent mark at the end of the subtitle line (08.7, "Шапка"), as tall as a line
    // of its text, so the header keeps its height when the day closes (GT-278).
    ...circle(SIZES['size/badge-compact']),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.accent,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING['space/gap'],
  },
  content: {
    paddingTop: SPACING['space/gap'],
    paddingBottom: SPACING['space/section'],
    gap: SPACING['space/row'],
  },
  finish: {
    paddingTop: SPACING['space/gap'],
  },
  /** `Plan a new cycle` over `Copy current cycle` (GT-279), the same gap as between the others. */
  cycleActions: {
    paddingTop: SPACING['space/gap'],
    gap: SPACING['space/gap'],
  },
  finishHint: {
    paddingTop: SPACING['space/gap'],
    textAlign: 'center',
    fontSize: TYPOGRAPHY['type/meta'].fontSize,
    color: COLORS['text/muted'],
  },
  unlocksCaption: {
    paddingTop: SPACING['space/gap'],
    textAlign: 'center',
    fontSize: TYPOGRAPHY['type/meta'].fontSize,
    color: COLORS['text/faint'],
  },
});
