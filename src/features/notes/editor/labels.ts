import { BLOCK_COLORS, BLOCK_TYPE_CATALOG, type NoteBlockColor, type NoteBlockType } from '@/features/notes/types';
import { t } from '@/i18n';

/**
 * Editor texts in the current language. The editor receives them as a prop:
 * on phones it runs in a web view, which does not share the app's language setting.
 */
export function getEditorLabels() {
  const blocks = Object.fromEntries(
    BLOCK_TYPE_CATALOG.map((item) => [item.type, t(item.type === 'todo' ? 'Задача' : item.label)]),
  ) as Record<NoteBlockType, string>;
  const colors = Object.fromEntries(
    Object.entries(BLOCK_COLORS).map(([key, meta]) => [key, t(meta.label)]),
  ) as Record<NoteBlockColor, string>;
  return {
    blocks,
    colors,
    untitled: t('Без названия'),
    placeholder: t('Пишите или нажмите /'),
    heading: t('Заголовок'),
    toggleTitle: t('Раскрывающийся блок'),
    toggleButton: t('Показать или скрыть содержимое'),
    addIcon: t('Добавить иконку'),
    changeIcon: t('Сменить иконку'),
    addCover: t('Добавить обложку'),
    changeCover: t('Сменить обложку'),
    moveCover: t('Сдвинуть'),
    moveCoverHint: t('Потяните фото вверх или вниз'),
    save: t('Готово'),
    cancel: t('Отмена'),
    bold: t('Жирный'),
    italic: t('Курсив'),
    strike: t('Зачёркнутый'),
    code: t('Код'),
    link: t('Ссылка'),
    linkPlaceholder: t('Вставьте адрес'),
    removeLink: t('Убрать ссылку'),
    turnInto: t('Превратить'),
    color: t('Цвет'),
    duplicate: t('Дублировать'),
    delete: t('Удалить'),
    moveUp: t('Выше'),
    moveDown: t('Ниже'),
    back: t('Назад'),
    blockMenu: t('Перетащить или открыть меню блока'),
    addBlock: t('Добавить блок'),
    blockType: t('Тип блока'),
    indent: t('Вложить'),
    outdent: t('Уменьшить отступ'),
    undo: t('Отменить'),
    nothingFound: t('Ничего не найдено'),
    pageDeleted: t('Страница удалена'),
    unreadable: t('Эту страницу нельзя открыть в этой версии приложения. Обновите приложение.'),
  };
}

export type EditorLabels = ReturnType<typeof getEditorLabels>;
