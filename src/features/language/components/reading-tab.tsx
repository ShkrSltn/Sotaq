import { type ComponentRef, type ReactNode, type RefObject, useRef, useState } from 'react';
import {
  FlatList,
  type GestureResponderEvent,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  type TextInput,
  View,
} from 'react-native';

import { MenuList, MenuSurface } from '@/components/action-menu';
import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon, type IconName } from '@/components/app-icon';
import { useToast } from '@/components/toast-context';
import { AddBox, PendingList } from '@/features/language/components/add-box';
import {
  IconButton,
  ListSkeleton,
  Message,
  readFlag,
  saveChoice,
  StatusDot,
  StatusPicker,
  TextButton,
} from '@/features/language/components/language-ui';
import type { LanguageData, LanguageStore, PendingAdd } from '@/features/language/language-store';
import {
  type AnalyzedSentenceRecord,
  type LanguageRecord,
  VOCAB_STATUS_META,
  type VocabWordRecord,
} from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import type { SentenceToken } from '@/services/ai/language-ai';
import { useSpeech } from '@/services/speech';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';

const normalize = (text: string) => text.trim().toLowerCase();
const hasLetters = (text: string) => /[\p{L}\p{N}]/u.test(text);

type Piece = { text: string; token: SentenceToken | null };

/** Lays the analysed words over the original text, so that punctuation and line breaks stay. */
function splitText(sentence: AnalyzedSentenceRecord): Piece[] {
  const text = sentence.originalText;
  const lower = text.toLowerCase();
  const pieces: Piece[] = [];
  let position = 0;
  for (const token of sentence.tokens) {
    const surface = token.surface.trim();
    if (!hasLetters(surface)) continue;
    const start = lower.indexOf(surface.toLowerCase(), position);
    if (start < 0) continue;
    if (start > position) pieces.push({ text: text.slice(position, start), token: null });
    position = start + surface.length;
    pieces.push({ text: text.slice(start, position), token });
  }
  if (position < text.length) pieces.push({ text: text.slice(position), token: null });
  return pieces;
}

export function ReadingTab({
  store,
  language,
  data,
  failed,
  pending,
  query,
  openId,
  onOpen,
  onBack,
  onOpenWord,
  onOpenRule,
  addRef,
}: {
  store: LanguageStore;
  language: LanguageRecord;
  data: LanguageData | undefined;
  failed: boolean;
  pending: PendingAdd[];
  query: string;
  openId: string | null;
  onOpen: (sentenceId: string | null) => void;
  onBack: () => void;
  onOpenWord: (wordId: string) => void;
  onOpenRule: (ruleKey: string) => void;
  addRef: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();

  const texts = [...(data?.sentences ?? [])].reverse();
  const search = normalize(query);
  const visible = search
    ? texts.filter((item) =>
        `${item.originalText} ${item.translation}`.toLowerCase().includes(search),
      )
    : texts;
  const opened = texts.find((item) => item.id === openId);
  const selected = opened ?? (isDesktop ? visible[0] : undefined);

  const list = !data ? (
    failed ? (
      <Message title={t('Не удалось загрузить тексты')}>
        <TextButton label={t('Повторить')} onPress={store.retry} />
      </Message>
    ) : (
      <ListSkeleton />
    )
  ) : visible.length === 0 ? (
    search ? (
      <Message title={t('Ничего не нашлось')} />
    ) : pending.length > 0 ? null : (
      <Message
        title={t('Здесь будут ваши тексты')}
        text={t('Вставьте предложение или абзац сверху: слова подсветятся по вашему словарю')}
      />
    )
  ) : (
    <FlatList
      data={visible}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      style={styles.fill}
      contentContainerStyle={styles.listContent}
      renderItem={({ item }) => (
        <Pressable
          role="button"
          aria-current={isDesktop && item === selected ? 'true' : undefined}
          onPress={() => onOpen(item.id)}
          style={({ hovered }: { hovered?: boolean }) => [
            styles.row,
            isDesktop && item === selected
              ? { backgroundColor: colors.surfaceActive }
              : hovered
                ? { backgroundColor: colors.surfaceSubtle }
                : null,
          ]}>
          <Text numberOfLines={2} style={[styles.rowText, { color: colors.text }]}>
            {item.originalText}
          </Text>
          {item.translation ? (
            <Text numberOfLines={1} style={[styles.rowTranslation, { color: colors.muted }]}>
              {item.translation}
            </Text>
          ) : null}
        </Pressable>
      )}
    />
  );

  return (
    <View style={styles.split}>
      <View
        style={[
          styles.fill,
          isDesktop ? [styles.listPaneDesktop, { borderColor: colors.line }] : null,
          !isDesktop && selected ? styles.gone : null,
        ]}>
        <View style={[styles.top, isDesktop ? null : styles.topMobile]}>
          <AddBox store={store} langId={language.id} place="read" inputRef={addRef} />
          <PendingList store={store} items={pending} />
        </View>
        {visible.length > 0 ? (
          <Text style={[styles.listTitle, { color: colors.muted }]}>
            {search ? t('Найдено: {count}', { count: visible.length }) : t('Мои тексты: {count}', { count: visible.length })}
          </Text>
        ) : null}
        <View style={styles.fill}>{list}</View>
      </View>
      {selected && data ? (
        <TextPanel
          key={selected.id}
          store={store}
          language={language}
          text={selected}
          words={data.words}
          onBack={isDesktop ? undefined : onBack}
          onOpenWord={onOpenWord}
          onOpenRule={onOpenRule}
          onDeleted={() => {
            if (!isDesktop) return onBack();
            const index = visible.indexOf(selected);
            onOpen((visible[index + 1] ?? visible[index - 1])?.id ?? null);
          }}
        />
      ) : isDesktop ? (
        <View style={styles.textPane} />
      ) : null}
    </View>
  );
}

function TextPanel({
  store,
  language,
  text,
  words,
  onBack,
  onOpenWord,
  onOpenRule,
  onDeleted,
}: {
  store: LanguageStore;
  language: LanguageRecord;
  text: AnalyzedSentenceRecord;
  words: VocabWordRecord[];
  onBack?: () => void;
  onOpenWord: (wordId: string) => void;
  onOpenRule: (ruleKey: string) => void;
  onDeleted: () => void;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const { isDesktop } = useViewport();
  const { speak, speakingId } = useSpeech();
  const menuRef = useRef<ComponentRef<typeof View>>(null);
  const [menu, setMenu] = useState<AnchorRect | null>(null);
  const [active, setActive] = useState<{ token: SentenceToken; anchor: AnchorRect } | null>(null);
  const [showTranslation, setShowTranslation] = useState(() => readFlag('sotaq_lang_text_translation'));
  const [showGrammar, setShowGrammar] = useState(() => readFlag('sotaq_lang_text_grammar'));

  const byTerm = new Map(words.map((word) => [normalize(word.term), word]));
  const wordOf = (token: SentenceToken) =>
    byTerm.get(normalize(token.lemma || token.surface)) ?? byTerm.get(normalize(token.surface));
  const pieces = splitText(text);
  const missing = new Map(
    pieces.flatMap(({ token }) =>
      token && !wordOf(token) ? [[normalize(token.lemma || token.surface), token] as const] : [],
    ),
  );
  const statuses = new Set(pieces.map(({ token }) => token && wordOf(token)?.status));
  /** Statuses that are underlined in this text. */
  const marked = (['new', 'learning'] as const).filter((status) => statuses.has(status));
  const hasGrammar = Boolean(text.grammarSummary) || text.rules.length > 0;

  const run = (action: () => void) => () => {
    setMenu(null);
    setTimeout(action, 0);
  };
  const remove = () => {
    void store.deleteSentence(language.id, text.id);
    const step = store.lastStep();
    onDeleted();
    toast.show({
      title: t('Текст удалён'),
      tone: 'undo',
      action: { label: t('Вернуть'), onPress: () => void store.undo(step) },
    });
  };
  const addAll = async () => {
    await Promise.all([...missing.values()].map((token) => store.addToken(language.id, text.id, token)));
  };
  const copy = async () => {
    const message = text.translation
      ? `${text.originalText}\n\n${text.translation}`
      : text.originalText;
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(message);
        toast.show({ title: t('Скопировано'), tone: 'success', icon: 'copy' });
      } else {
        await Share.share({ message });
      }
    } catch {
      toast.show({ title: t('Не удалось скопировать'), tone: 'warning' });
    }
  };

  return (
    <View style={isDesktop ? styles.textPane : styles.fill}>
      <View style={[styles.bar, isDesktop ? null : styles.barMobile]}>
        {onBack ? <IconButton icon="arrowLeft" label={t('Назад')} onPress={onBack} /> : null}
        <View style={styles.fill} />
        <IconButton
          icon="volume"
          label={t('Озвучить текст')}
          active={speakingId === text.id}
          onPress={() => speak(text.id, text.originalText, language.code)}
        />
        <View ref={menuRef} collapsable={false}>
          <IconButton
            icon="more"
            label={t('Действия с текстом')}
            onPress={() => measureAnchor(menuRef.current, setMenu)}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, isDesktop ? null : styles.contentMobile]}>
        <Text style={[styles.text, isDesktop ? null : styles.textMobile, { color: colors.text }]}>
          {pieces.map((piece, index) =>
            piece.token ? (
              <TokenText
                key={index}
                text={piece.text}
                word={wordOf(piece.token)}
                selected={active?.token === piece.token}
                onPress={(anchor) => setActive({ token: piece.token as SentenceToken, anchor })}
              />
            ) : (
              piece.text
            ),
          )}
        </Text>

        <View style={styles.legend}>
          <Text style={[styles.legendText, { color: colors.muted }]}>
            {t('Нажмите на слово, чтобы увидеть перевод')}
          </Text>
          {marked.length > 0 ? (
            <Text style={[styles.legendText, { color: colors.muted }]}>{t('Подчёркнуты:')}</Text>
          ) : null}
          {marked.map((status) => (
            <View key={status} style={styles.legendItem}>
              <StatusDot status={status} />
              <Text style={[styles.legendText, { color: colors.muted }]}>
                {t(VOCAB_STATUS_META[status].label)}
              </Text>
            </View>
          ))}
        </View>

        {text.translation ? (
          <Block
            icon="language"
            title={t('Перевод')}
            open={showTranslation}
            onToggle={() => {
              saveChoice('sotaq_lang_text_translation', showTranslation ? '0' : '1');
              setShowTranslation(!showTranslation);
            }}>
            <Text selectable style={[styles.extra, { color: colors.text }]}>
              {text.translation}
            </Text>
          </Block>
        ) : null}
        {hasGrammar ? (
          <Block
            icon="study"
            title={t('Грамматика в тексте')}
            open={showGrammar}
            onToggle={() => {
              saveChoice('sotaq_lang_text_grammar', showGrammar ? '0' : '1');
              setShowGrammar(!showGrammar);
            }}>
            {text.grammarSummary ? (
              <Text selectable style={[styles.extra, { color: colors.text }]}>
                {text.grammarSummary}
              </Text>
            ) : null}
            {text.rules.map((rule, index) => (
              <Pressable
                key={index}
                role="link"
                disabled={!rule.ruleKey}
                onPress={() => rule.ruleKey && onOpenRule(rule.ruleKey)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.rule,
                  isDesktop ? null : styles.ruleMobile,
                  { backgroundColor: hovered && rule.ruleKey ? colors.surfaceActive : colors.surfaceSubtle },
                ]}>
                {rule.level ? (
                  <Text style={[styles.ruleLevel, { color: colors.accent }]}>{rule.level}</Text>
                ) : null}
                <Text style={[styles.ruleTitle, { color: colors.text }]}>{rule.title}</Text>
                {rule.ruleKey ? (
                  <>
                    <Text style={[styles.legendText, { color: colors.muted }]}>{t('Открыть правило')}</Text>
                    <AppIcon name="chevronRight" size={14} color={colors.muted} />
                  </>
                ) : null}
              </Pressable>
            ))}
          </Block>
        ) : null}
      </ScrollView>

      {active ? (
        <TokenCard
          token={active.token}
          anchor={active.anchor}
          word={wordOf(active.token)}
          speaking={speakingId === 'token'}
          onSpeak={() => speak('token', active.token.surface, language.code)}
          onAdd={() => void store.addToken(language.id, text.id, active.token)}
          onStatus={(wordId, status) => void store.updateWord(language.id, wordId, { status })}
          onOpenWord={(wordId) => {
            setActive(null);
            setTimeout(() => onOpenWord(wordId), 0);
          }}
          onClose={() => setActive(null)}
        />
      ) : null}
      {menu ? (
        <MenuSurface anchor={menu} height={missing.size > 0 ? 120 : 84} onClose={() => setMenu(null)}>
          <MenuList
            items={[
              ...(missing.size > 0
                ? ([
                    {
                      key: 'add',
                      label: t('Новые слова в словарь: {count}', { count: missing.size }),
                      icon: 'plus',
                      onPress: run(() => void addAll()),
                    },
                  ] as const)
                : []),
              { key: 'copy', label: Platform.OS === 'web' ? t('Копировать') : t('Поделиться'), icon: 'copy', onPress: run(() => void copy()) },
              { key: 'delete', label: t('Удалить текст'), icon: 'trash', danger: true, onPress: run(remove) },
            ]}
          />
        </MenuSurface>
      ) : null}
    </View>
  );
}

/** A word inside the flowing text: colour tells how well it is known. */
function TokenText({
  text,
  word,
  selected,
  onPress,
}: {
  text: string;
  word: VocabWordRecord | undefined;
  selected: boolean;
  onPress: (anchor: AnchorRect) => void;
}) {
  const colors = useThemeColors();
  const [hovered, setHovered] = useState(false);
  const color = word && word.status !== 'known' ? VOCAB_STATUS_META[word.status].dotColor : null;

  const open = (target: unknown, fallback: { x: number; y: number }) => {
    const element = target as HTMLElement | null;
    const box = element?.getBoundingClientRect?.();
    onPress(
      box
        ? { x: box.left, y: box.top, width: box.width, height: box.height }
        : { ...fallback, width: 1, height: 20 },
    );
  };
  const webProps =
    Platform.OS === 'web'
      ? {
          tabIndex: 0 as const,
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          onKeyDown: (event: { key: string; currentTarget: unknown; preventDefault: () => void }) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            open(event.currentTarget, { x: 0, y: 0 });
          },
        }
      : null;

  return (
    <Text
      {...(webProps as object)}
      role="button"
      onPress={(event: GestureResponderEvent) =>
        open(event.currentTarget, { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY })
      }
      style={[
        color
          ? { textDecorationLine: 'underline', textDecorationColor: color }
          : null,
        color
          ? ({ backgroundColor: withAlpha(color, 0.16), textDecorationThickness: 2, textUnderlineOffset: 5 } as object)
          : null,
        styles.token,
        hovered || selected ? { backgroundColor: colors.surfaceActive } : null,
      ]}>
      {text}
    </Text>
  );
}

/** A part of the text's analysis: its name is always visible, the content folds. */
function Block({
  icon,
  title,
  open,
  onToggle,
  children,
}: {
  icon: IconName;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  return (
    <View style={[styles.block, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Pressable
        role="button"
        aria-expanded={open}
        onPress={onToggle}
        style={({ hovered }: { hovered?: boolean }) => [
          styles.blockHeader,
          isDesktop ? null : styles.toggleMobile,
          hovered ? { backgroundColor: colors.surfaceSubtle } : null,
        ]}>
        <AppIcon name={icon} size={15} color={colors.accent} />
        <Text style={[styles.blockTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.legendText, { color: colors.muted }]}>{open ? t('Скрыть') : t('Показать')}</Text>
        <AppIcon name={open ? 'chevronUp' : 'chevronDown'} size={14} color={colors.muted} />
      </Pressable>
      {open ? <View style={styles.blockBody}>{children}</View> : null}
    </View>
  );
}

function TokenCard({
  token,
  anchor,
  word,
  speaking,
  onSpeak,
  onAdd,
  onStatus,
  onOpenWord,
  onClose,
}: {
  token: SentenceToken;
  anchor: AnchorRect;
  word: VocabWordRecord | undefined;
  speaking: boolean;
  onSpeak: () => void;
  onAdd: () => void;
  onStatus: (wordId: string, status: VocabWordRecord['status']) => void;
  onOpenWord: (wordId: string) => void;
  onClose: () => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const [adding, setAdding] = useState(false);
  const details = [token.partOfSpeech, token.role].filter(Boolean).join(' · ');
  return (
    <MenuSurface anchor={anchor} height={190} onClose={onClose}>
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardTerm, { color: colors.text }]}>{token.lemma || token.surface}</Text>
          <IconButton icon="volume" label={t('Озвучить')} active={speaking} onPress={onSpeak} />
        </View>
        <Text style={[styles.cardTranslation, { color: colors.text }]}>
          {token.translation || word?.translation || t('Перевода нет')}
        </Text>
        {details ? <Text style={[styles.cardDetails, { color: colors.muted }]}>{details}</Text> : null}
        <View style={styles.cardActions}>
          {word ? (
            <>
              <StatusPicker status={word.status} onChange={(status) => onStatus(word.id, status)} />
              <Pressable
                role="link"
                onPress={() => onOpenWord(word.id)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.openWord,
                  isDesktop ? null : styles.toggleMobile,
                  hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                ]}>
                <StatusDot status={word.status} />
                <Text style={[styles.toggleText, { color: colors.muted }]}>{t('Открыть в словаре')}</Text>
              </Pressable>
            </>
          ) : (
            <TextButton
              primary
              icon="plus"
              label={adding ? t('Добавляю…') : t('В словарь')}
              onPress={() => {
                if (adding) return;
                setAdding(true);
                onAdd();
              }}
            />
          )}
        </View>
      </View>
    </MenuSurface>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0, minHeight: 0 },
  gone: { display: 'none' },
  split: { flex: 1, minHeight: 0, flexDirection: 'row' },
  listPaneDesktop: { minWidth: 300, maxWidth: 420, borderRightWidth: StyleSheet.hairlineWidth },
  textPane: { flex: 1.7, minWidth: 0, minHeight: 0 },
  top: { gap: 8, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12 },
  topMobile: { paddingTop: 8 },
  listContent: { paddingHorizontal: 12, paddingBottom: 24, gap: 4 },
  row: { paddingHorizontal: 12, paddingVertical: 11, borderRadius: 8, gap: 4 },
  rowText: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  rowTranslation: { fontSize: 13, lineHeight: 18 },
  bar: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 12 },
  barMobile: { paddingHorizontal: 4 },
  content: { width: '100%', maxWidth: 760, paddingHorizontal: 40, paddingTop: 8, paddingBottom: 56 },
  contentMobile: { paddingHorizontal: 20 },
  text: { fontSize: 22, lineHeight: 40 },
  textMobile: { fontSize: 20, lineHeight: 36 },
  token: { borderRadius: 4, ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null) },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 4, marginTop: 10, marginBottom: 24 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 13, lineHeight: 18 },
  block: { borderWidth: 1, borderRadius: 10, marginBottom: 12, overflow: 'hidden' },
  blockHeader: { height: 42, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 14 },
  blockTitle: { flex: 1, fontSize: 14, fontWeight: '600' },
  blockBody: { gap: 10, paddingHorizontal: 14, paddingTop: 2, paddingBottom: 14 },
  listTitle: { paddingHorizontal: 24, paddingBottom: 6, fontSize: 13, fontWeight: '500' },
  toggleMobile: { height: 44 },
  toggleText: { fontSize: 13, fontWeight: '500' },
  extra: { fontSize: 15, lineHeight: 24 },
  rule: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  ruleMobile: { minHeight: 44 },
  ruleLevel: { fontSize: 13, fontWeight: '600' },
  ruleTitle: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20 },
  card: { padding: 10, gap: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTerm: { flexShrink: 1, fontSize: 17, fontWeight: '600' },
  cardTranslation: { fontSize: 15, lineHeight: 21 },
  cardDetails: { fontSize: 13, lineHeight: 18 },
  cardActions: { gap: 4, marginTop: 8 },
  openWord: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderRadius: 6 },
});
