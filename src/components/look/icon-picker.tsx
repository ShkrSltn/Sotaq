import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { getLocale, t } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

import { GLYPHS } from './glyphs';
import { ICON_COLORS, type IconColor, NO_ICON, parseIcon } from './look';
import { Emoji } from './page-icon';
import { PickerBody, PickerInput, PickerTabs, UploadTab, useImageUpload } from './picker-ui';

export const ICON_PICKER_WIDTH = 382;
const HEIGHT = 420;
const HEADER = 30;

type EmojiItem = { emoji: string; ru: string; en: string; words: string };
type EmojiGroup = { group: number; items: EmojiItem[] };
type Choice = { key: string; value: string; label: string };
type Row = { key: string; title?: string; choices?: Choice[]; first: number };
type Tab = 'emoji' | 'glyph' | 'image';

const GROUP_TITLES: Record<number, string> = {
  0: 'Смайлики',
  1: 'Люди',
  3: 'Животные и природа',
  4: 'Еда и напитки',
  5: 'Путешествия и места',
  6: 'Занятия',
  7: 'Предметы',
  8: 'Символы',
  9: 'Флаги',
};

const clean = (text: string) => text.toLowerCase().replaceAll('ё', 'е').trim();
const matches = (words: string, query: string[]) => query.every((part) => ` ${words}`.includes(` ${part}`));

/** Windows draws country flags as two letters. */
const NO_FLAGS = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Windows/.test(navigator.userAgent);

let emojiGroups: EmojiGroup[] | null = null;
async function loadEmoji(): Promise<EmojiGroup[]> {
  if (!emojiGroups) {
    const data = (await import('./emoji.json')).default as { group: number; items: string[][] }[];
    emojiGroups = data
      .filter(({ group }) => !(NO_FLAGS && group === 9))
      .map(({ group, items }) => ({
        group,
        items: items.map(([emoji, ru, en, words]) => ({ emoji, ru, en, words })),
      }));
  }
  return emojiGroups;
}

const RECENT_KEY = 'sotaq_recent_emoji';
let recent: string[] | null = null;
function recentEmoji(): string[] {
  if (!recent) {
    try {
      const saved: unknown = Platform.OS === 'web' ? JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') : [];
      recent = Array.isArray(saved) ? saved.filter((item) => typeof item === 'string') : [];
    } catch {
      recent = [];
    }
  }
  return recent;
}
function rememberEmoji(emoji: string) {
  recent = [emoji, ...recentEmoji().filter((item) => item !== emoji)].slice(0, 20);
  try {
    if (Platform.OS === 'web') localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch {
    // Private mode: the list lives until the page closes
  }
}

let lastColor: IconColor = 'default';

function toRows(sections: { title: string | null; choices: Choice[] }[], columns: number): Row[] {
  const rows: Row[] = [];
  let first = 0;
  for (const { title, choices } of sections) {
    if (choices.length === 0) continue;
    if (title) rows.push({ key: `title:${title}`, title, first });
    for (let at = 0; at < choices.length; at += columns) {
      const part = choices.slice(at, at + columns);
      rows.push({ key: `${title ?? ''}:${at}`, choices: part, first });
      first += part.length;
    }
  }
  return rows;
}

export function IconPicker({
  icon,
  standard = NO_ICON,
  onPick,
}: {
  icon: string;
  /** Icon that «Убрать» returns to. */
  standard?: string;
  onPick: (icon: string) => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const { width } = useWindowDimensions();
  const current = parseIcon(icon);
  const [tab, setTab] = useState<Tab>(
    current.kind === 'glyph' || (current.kind === 'basic' && icon !== standard) ? 'glyph' : 'emoji',
  );
  const [color, setColor] = useState<IconColor>(current.kind === 'glyph' ? current.color : lastColor);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [groups, setGroups] = useState(emojiGroups);
  const [recents] = useState(recentEmoji);
  const [loadFailed, setLoadFailed] = useState(false);
  const listRef = useRef<FlatList<Row>>(null);
  const deferredQuery = useDeferredValue(clean(query));

  const { busy, error, choose } = useImageUpload('icon', onPick);

  useEffect(() => {
    loadEmoji().then(setGroups, () => setLoadFailed(true));
  }, []);

  const cell = isDesktop ? 36 : 46;
  const columns = isDesktop ? 10 : Math.max(6, Math.floor((width - 20) / cell));
  const parts = deferredQuery.split(/\s+/).filter(Boolean);
  const isRu = getLocale() === 'ru';

  const emojiChoice = (item: EmojiItem): Choice => ({
    key: item.emoji,
    value: item.emoji,
    label: isRu ? item.ru : item.en,
  });
  const emojiSections = () => {
    if (!groups) return [];
    if (parts.length > 0) {
      const found = groups.flatMap(({ items }) =>
        items.filter((item) => item.emoji === deferredQuery || matches(item.words, parts)),
      );
      const named = (item: EmojiItem) =>
        clean(item.ru).startsWith(deferredQuery) || clean(item.en).startsWith(deferredQuery);
      return [
        { title: null, choices: [...found.filter(named), ...found.filter((item) => !named(item))].map(emojiChoice) },
      ];
    }
    return [
      { title: t('Недавние'), choices: recents.slice(0, columns).map((value) => ({ key: value, value, label: value })) },
      ...groups.map(({ group, items }) => ({ title: t(GROUP_TITLES[group]), choices: items.map(emojiChoice) })),
    ];
  };
  const glyphSections = () => [
    {
      title: null,
      choices: Object.entries(GLYPHS)
        .filter(([name, [, words]]) => matches(`${name.toLowerCase()} ${words}`, parts))
        .map(([name, [, words]]) => ({ key: name, value: `icon:${name}:${color}`, label: words.split(' ')[isRu ? 0 : words.split(' ').length - 1] })),
    },
  ];
  const rows = toRows(tab === 'emoji' ? emojiSections() : glyphSections(), columns);
  const flat = rows.flatMap((row) => row.choices ?? []);
  const offsets: number[] = [];
  let total = 0;
  for (const row of rows) {
    offsets.push(total);
    total += row.title ? HEADER : cell;
  }

  const pick = (value: string) => {
    if (tab === 'emoji') rememberEmoji(value);
    // A bare 📄 is how old pages say «no icon»
    onPick(value === '📄' ? '📄\uFE0F' : value);
  };

  const moveTo = (index: number) => {
    const next = Math.max(-1, Math.min(flat.length - 1, index));
    setActive(next);
    const row = rows.findIndex(({ choices, first }) => choices && next >= first && next < first + choices.length);
    if (row >= 0) listRef.current?.scrollToIndex({ index: row, viewPosition: 0.5, animated: false });
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setActive(-1);
  };

  return (
    <View style={{ height: isDesktop ? HEIGHT : 460 }}>
      <PickerTabs<Tab>
        tabs={[
          { key: 'emoji', label: t('Эмодзи') },
          { key: 'glyph', label: t('Иконки') },
          { key: 'image', label: t('Своя картинка') },
        ]}
        value={tab}
        onChange={switchTab}
        onRemove={current.kind === 'none' || icon === standard ? null : () => onPick(standard)}
      />
      <PickerBody busy={busy} error={error}>
        {tab === 'image' ? (
          <UploadTab hint={t('Обрежется до квадрата')} onChoose={() => void choose()} />
        ) : (
          <>
            <View style={styles.tools}>
              <PickerInput
                key={tab}
                icon="search"
                value={query}
                onChangeText={(text) => {
                  setQuery(text);
                  setActive(clean(text) ? 0 : -1);
                  listRef.current?.scrollToOffset({ offset: 0, animated: false });
                }}
                placeholder={t('Поиск')}
                aria-label={t('Поиск')}
                submitBehavior="submit"
                onSubmitEditing={() => flat[active] && pick(flat[active].value)}
                onKeyPress={(event) => {
                  const { key } = event.nativeEvent;
                  const step = { ArrowDown: columns, ArrowUp: -columns, ArrowRight: 1, ArrowLeft: -1 }[key];
                  if (!step || (active < 0 && key !== 'ArrowDown')) return;
                  event.preventDefault();
                  moveTo(active < 0 ? 0 : active + step);
                }}
              />
              <Pressable
                role="button"
                aria-label={t('Случайная иконка')}
                disabled={flat.length === 0}
                onPress={() => pick(flat[Math.floor(Math.random() * flat.length)].value)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.random,
                  isDesktop ? null : styles.randomMobile,
                  { borderColor: colors.line, backgroundColor: hovered ? colors.surfaceActive : 'transparent' },
                ]}>
                <AppIcon name="shuffle" size={16} color={colors.muted} />
              </Pressable>
            </View>
            {tab === 'glyph' ? (
              <View role="radiogroup" aria-label={t('Цвет')} style={styles.colors}>
                {(Object.keys(ICON_COLORS) as IconColor[]).map((key) => (
                  <Pressable
                    key={key}
                    role="radio"
                    aria-checked={key === color}
                    aria-label={t(ICON_COLORS[key].label)}
                    onPress={() => {
                      lastColor = key;
                      setColor(key);
                    }}
                    style={[styles.color, isDesktop ? null : styles.colorMobile]}>
                    <View style={[styles.ring, { borderColor: key === color ? colors.text : 'transparent' }]}>
                      <View style={[styles.dot, { backgroundColor: ICON_COLORS[key].hex ?? colors.text }]} />
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <FlatList
              ref={listRef}
              data={rows}
              extraData={active}
              style={styles.list}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={12}
              windowSize={7}
              getItemLayout={(_, index) => ({ length: rows[index].title ? HEADER : cell, offset: offsets[index], index })}
              ListEmptyComponent={
                tab === 'glyph' || groups || loadFailed ? (
                  <Text style={[styles.empty, { color: colors.muted }]}>
                    {tab === 'emoji' && loadFailed ? t('Не удалось загрузить эмодзи') : t('Ничего не нашлось')}
                  </Text>
                ) : undefined
              }
              renderItem={({ item: row }) =>
                row.choices ? (
                  <View style={styles.row}>
                    {row.choices.map((choice, at) => {
                      const [glyph] = tab === 'glyph' ? GLYPHS[choice.key] : [null];
                      const Glyph = glyph;
                      return (
                        <Pressable
                          key={choice.key}
                          role="button"
                          aria-label={choice.label}
                          tabIndex={-1}
                          onPress={() => pick(choice.value)}
                          style={({ hovered }: { hovered?: boolean }) => [
                            styles.cell,
                            { width: isDesktop ? cell : Math.floor((width - 16) / columns), height: cell },
                            hovered || row.first + at === active || choice.value === icon
                              ? { backgroundColor: colors.surfaceActive }
                              : null,
                          ]}>
                          {Glyph ? (
                            <Glyph size={isDesktop ? 21 : 26} strokeWidth={1.85} color={ICON_COLORS[color].hex ?? colors.text} />
                          ) : (
                            <Emoji emoji={choice.value} size={isDesktop ? 24 : 30} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={[styles.title, { color: colors.muted }]}>{row.title}</Text>
                )
              }
            />
          </>
        )}
      </PickerBody>
    </View>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', gap: 6, padding: 6 },
  random: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  randomMobile: { width: 44, height: 44 },
  colors: { flexDirection: 'row', paddingHorizontal: 2, paddingBottom: 6 },
  color: { width: 32, height: 28, alignItems: 'center', justifyContent: 'center' },
  colorMobile: { width: 38, height: 44 },
  ring: { padding: 2, borderWidth: 1.5, borderRadius: 12 },
  dot: { width: 15, height: 15, borderRadius: 8 },
  list: { flex: 1 },
  row: { flexDirection: 'row', paddingHorizontal: 1 },
  cell: { borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  title: { height: HEADER, lineHeight: HEADER, fontSize: 12, fontWeight: '500', paddingHorizontal: 7 },
  empty: { padding: 24, fontSize: 14, textAlign: 'center' },
});
