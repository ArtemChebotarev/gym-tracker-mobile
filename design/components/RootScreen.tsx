// RootScreen — the shared frame for a root tab screen (Today, Mesocycles, Library). Owns the
// top safe-area inset, the screen padding, and the title row using `type/screen-title` — the
// typography token's own "Где используется" entry in 08.0 · Design SDK is literally "Заголовок
// корневого экрана" (singular: the root screen title), i.e. the same title treatment across all
// three tabs is the documented intent, not a per-screen choice. Every root screen composing its
// own header/SafeAreaView by hand risked the title drifting a few points between tabs the moment
// one of them used a different padding or forgot the safe-area wrap; owning both here means the
// title lands in the exact same place on every tab with no per-screen alignment to get right.
//
// The native per-tab header is hidden (see app/(tabs)/_layout.tsx) specifically so this is the
// only header a root screen shows — see that file's comment for why.
//
// The optional title parts exist for the workout screen's header (08.7 · Тренировка, "Шапка",
// shown by the Today tab): a faint `titleSuffix` in the same `type/screen-title` line (`Week 6` +
// `Day 2`), a `subtitle` line under it, and a `subtitleAccessory` at the end of that line (the
// Deload badge, the completed check). They stay generic — the caller resolves their content.
//
// The marks sit on the subtitle line, not after the title (GT-278): the title line also holds the
// trailing buttons, and with a badge and a check beside them the only thing left to give way was
// the title itself, which broke as `Week 4 Day` / `2`. On the subtitle line the text gives way
// instead — one line, cut with an ellipsis — and the title line never changes when a day closes.
//
// `onBack` is for the one screen that is a tab root in one place and a pushed page in another: the
// workout screen, which the Today tab shows and which a closed block's grid pushes as `session/[id]`
// (08.9, task 130). Pushed, it needs a way back, so a back button sits on a row of its own above the
// title, where 08.9's mockup puts it. A tab root never passes it, and then nothing changes.

import type { ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackIcon } from '../icons/BackIcon';
import { COLORS, ICON_SIZES, SPACING, TYPOGRAPHY } from '../tokens';
import { IconButton } from './IconButton';

export type RootScreenProps = {
  title: string;
  /** Rendered after `title` in the same line, in `text/faint`. */
  titleSuffix?: string;
  /** A secondary line under the title — one line, cut with an ellipsis when it doesn't fit. */
  subtitle?: string;
  /** Status marks at the end of the subtitle line; they keep their size, the subtitle gives way. */
  subtitleAccessory?: ReactNode;
  trailing?: ReactNode;
  /**
   * Makes the title line tappable. Nothing in the frame reacts visually — a title that looked
   * pressable would be a control, and it isn't one; this is for a screen that hides something
   * behind repeated taps on it.
   */
  onTitlePress?: () => void;
  /** Draws a back button above the title — only for the screen pushed as a page (see above). */
  onBack?: () => void;
  children?: ReactNode;
};

export function RootScreen({
  title,
  titleSuffix,
  subtitle,
  subtitleAccessory,
  trailing,
  onTitlePress,
  onBack,
  children,
}: RootScreenProps) {
  const titleLine = (
    <Text style={styles.title}>
      {title}
      {titleSuffix !== undefined && <Text style={styles.titleSuffix}>{` ${titleSuffix}`}</Text>}
    </Text>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {onBack !== undefined && (
        <View style={styles.navigation}>
          <IconButton accessibilityLabel="Back" onPress={onBack}>
            <BackIcon size={ICON_SIZES['icon/button']} color={COLORS['text/secondary']} />
          </IconButton>
        </View>
      )}
      <Pressable accessible={false} style={styles.header} onPress={Keyboard.dismiss}>
        <View style={styles.heading}>
          {/* A plain View unless someone is listening: a Pressable, even a disabled one, adds
              press handling and an accessibility state to a title that is only ever text. */}
          {onTitlePress === undefined ? (
            <View style={styles.titleRow}>{titleLine}</View>
          ) : (
            <Pressable style={styles.titleRow} onPress={onTitlePress}>
              {titleLine}
            </Pressable>
          )}
          {(subtitle !== undefined || subtitleAccessory !== undefined) && (
            <View style={styles.subtitleRow}>
              {subtitle !== undefined && (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              )}
              {subtitleAccessory}
            </View>
          )}
        </View>
        {trailing}
      </Pressable>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS['surface/page'],
    paddingHorizontal: SPACING['space/screen'],
    paddingTop: SPACING['space/screen'],
    gap: SPACING['space/gap'],
  },
  navigation: {
    flexDirection: 'row',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING['space/gap'],
  },
  heading: {
    flexShrink: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING['space/gap'],
  },
  title: {
    flexShrink: 1,
    fontSize: TYPOGRAPHY['type/screen-title'].fontSize,
    fontWeight: TYPOGRAPHY['type/screen-title'].fontWeight,
    color: COLORS['text/primary'],
  },
  titleSuffix: {
    color: COLORS['text/faint'],
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING['space/gap-tight'],
  },
  subtitle: {
    flexShrink: 1,
    fontSize: TYPOGRAPHY['type/body'].fontSize,
    fontWeight: TYPOGRAPHY['type/body'].fontWeight,
    color: COLORS['text/muted'],
  },
});
