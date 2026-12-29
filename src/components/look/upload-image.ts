import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { t } from '@/i18n';
import { apiClient } from '@/services/api-client';

export type ImageUse = 'icon' | 'cover';

const ICON_SIZE = 256;
/** The server takes requests up to 2 MB. */
const MAX_BASE64 = 1_900_000;
const COVER_STEPS = [
  { width: 1920, compress: 0.84 },
  { width: 1600, compress: 0.7 },
  { width: 1280, compress: 0.55 },
] as const;

async function encode(uri: string, use: ImageUse): Promise<string> {
  const source = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = source;
  if (use === 'icon') {
    const side = Math.min(width, height);
    const context = ImageManipulator.manipulate(source).crop({
      originX: Math.floor((width - side) / 2),
      originY: Math.floor((height - side) / 2),
      width: side,
      height: side,
    });
    if (side > ICON_SIZE) context.resize({ width: ICON_SIZE, height: ICON_SIZE });
    const image = await context.renderAsync();
    return (await image.saveAsync({ base64: true, format: SaveFormat.PNG })).base64 ?? '';
  }
  let result = '';
  for (const step of COVER_STEPS) {
    const context = ImageManipulator.manipulate(source);
    if (width > step.width) context.resize({ width: step.width });
    const image = await context.renderAsync();
    result = (await image.saveAsync({ base64: true, format: SaveFormat.JPEG, compress: step.compress })).base64 ?? '';
    if (result.length <= MAX_BASE64) break;
  }
  return result;
}

/** Reduces the picture on the device, sends it and returns the value to keep in the page. */
export async function uploadImage(uri: string, use: ImageUse): Promise<string> {
  const data = await encode(uri, use).catch(() => '');
  if (!data) throw new Error(t('Не удалось открыть это изображение'));
  return `file:${(await apiClient.post<{ id: string }>('/note-images', { data })).id}`;
}

export async function chooseImage(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}
