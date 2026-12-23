import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { type ThemeColors, useTheme } from '@/theme';
import { filledWeight } from './filledSymbols';

/** App icon names → SF Symbol (outline, filled) and Material Symbol. */
const icons = {
  feed: ['newspaper', 'newspaper.fill', 'dynamic_feed'],
  forum: ['bubble.left', 'bubble.left.fill', 'chat_bubble'],
  forums: ['bubble.left.and.bubble.right', 'bubble.left.and.bubble.right.fill', 'forum'],
  new: ['sparkles', 'sparkles', 'auto_awesome'],
  search: ['magnifyingglass', 'magnifyingglass', 'search'],
  alerts: ['bell', 'bell.fill', 'notifications'],
  me: ['person', 'person.fill', 'person'],
  messages: ['envelope', 'envelope.fill', 'mail'],
  markRead: ['checkmark.circle', 'checkmark.circle.fill', 'done_all'],
  back: ['chevron.left', 'chevron.left', 'arrow_back'],
  chevron: ['chevron.right', 'chevron.right', 'chevron_right'],
  expand: ['chevron.down', 'chevron.down', 'expand_more'],
  collapse: ['chevron.up', 'chevron.up', 'expand_less'],
  bookmark: ['bookmark', 'bookmark.fill', 'bookmark'],
  share: ['square.and.arrow.up', 'square.and.arrow.up', 'share'],
  watch: ['bell', 'bell.fill', 'notifications'],
  reply: ['arrowshape.turn.up.left', 'arrowshape.turn.up.left.fill', 'reply'],
  react: ['face.smiling', 'face.smiling.fill', 'mood'],
  like: ['hand.thumbsup', 'hand.thumbsup.fill', 'thumb_up'],
  lock: ['lock', 'lock.fill', 'lock'],
  pin: ['pin', 'pin.fill', 'push_pin'],
  add: ['plus', 'plus', 'add'],
  close: ['xmark', 'xmark', 'close'],
  more: ['ellipsis', 'ellipsis', 'more_horiz'],
  photo: ['photo', 'photo.fill', 'photo'],
  camera: ['camera', 'camera.fill', 'photo_camera'],
  mention: ['at', 'at', 'alternate_email'],
  bold: ['bold', 'bold', 'format_bold'],
  italic: ['italic', 'italic', 'format_italic'],
  link: ['link', 'link', 'link'],
  quote: ['quote.opening', 'quote.opening', 'format_quote'],
  list: ['list.bullet', 'list.bullet', 'format_list_bulleted'],
  preview: ['eye', 'eye.fill', 'visibility'],
  down: ['arrow.down', 'arrow.down', 'arrow_downward'],
  up: ['arrow.up', 'arrow.up', 'arrow_upward'],
  voteUp: ['arrowtriangle.up', 'arrowtriangle.up.fill', 'arrow_drop_up'],
  voteDown: ['arrowtriangle.down', 'arrowtriangle.down.fill', 'arrow_drop_down'],
  star: ['star', 'star.fill', 'star'],
  staff: ['shield', 'shield.fill', 'shield'],
  check: ['checkmark', 'checkmark', 'check'],
  solution: ['checkmark.seal', 'checkmark.seal.fill', 'check_circle'],
  error: ['exclamationmark.triangle', 'exclamationmark.triangle.fill', 'error'],
  offline: ['wifi.slash', 'wifi.slash', 'wifi_off'],
  time: ['clock', 'clock.fill', 'schedule'],
  edit: ['pencil', 'pencil', 'edit'],
  settings: ['gearshape', 'gearshape.fill', 'settings'],
  signOut: ['rectangle.portrait.and.arrow.right', 'rectangle.portrait.and.arrow.right', 'logout'],
  report: ['flag', 'flag.fill', 'flag'],
  block: ['hand.raised', 'hand.raised.fill', 'block'],
  follow: ['person.badge.plus', 'person.badge.plus', 'person_add'],
  filter: ['line.3.horizontal.decrease', 'line.3.horizontal.decrease', 'filter_list'],
  sort: ['arrow.up.arrow.down', 'arrow.up.arrow.down', 'sort'],
  external: ['arrow.up.right.square', 'arrow.up.right.square', 'open_in_new'],
  key: ['key', 'key.fill', 'key'],
  info: ['info.circle', 'info.circle.fill', 'info'],
  rate: ['star.bubble', 'star.bubble.fill', 'reviews'],
} as const;

export type IconName = keyof typeof icons;

type Props = {
  name: IconName;
  filled?: boolean;
  size?: number;
  /** Palette role or a raw colour (raw only for token constants like reaction colours). */
  color?: keyof ThemeColors | ColorValue;
};

/** Decorative by default: give the surrounding control the accessibility label. */
export function Icon({ name, filled, size, color = 'ink' }: Props) {
  const t = useTheme();
  const [ios, iosFilled, android] = icons[name];
  const tint = typeof color === 'string' && color in t.colors ? t.colors[color as keyof ThemeColors] : color;
  return (
    <SymbolView
      name={{ ios: filled ? iosFilled : ios, android }}
      size={size ?? t.size.icon}
      tintColor={tint as ColorValue}
      weight={filled && filledWeight ? { ios: 'unspecified', android: filledWeight } : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
