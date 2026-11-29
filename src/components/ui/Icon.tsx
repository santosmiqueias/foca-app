import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ColorValue } from 'react-native';

/** Ícones com o mesmo nome no app inteiro: SF Symbols no iOS e Material Symbols no Android/web. */
const icons = {
  search: { ios: 'magnifyingglass', android: 'search' },
  cloudOff: { ios: 'icloud.slash', android: 'cloud_off' },
  postpone: { ios: 'calendar.badge.clock', android: 'event_upcoming' },
  send: { ios: 'arrow.up', android: 'arrow_upward' },
  checkOutline: { ios: 'checkmark.circle', android: 'task_alt' },
  home: { ios: 'house.fill', android: 'home' },
  tasks: { ios: 'checklist', android: 'checklist' },
  focus: { ios: 'timer', android: 'timer' },
  profile: { ios: 'person.crop.circle', android: 'person' },
  add: { ios: 'plus', android: 'add' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  circle: { ios: 'circle', android: 'radio_button_unchecked' },
  calendar: { ios: 'calendar', android: 'calendar_today' },
  clock: { ios: 'clock', android: 'schedule' },
  bell: { ios: 'bell.fill', android: 'notifications' },
  bellOff: { ios: 'bell.slash', android: 'notifications_off' },
  trash: { ios: 'trash', android: 'delete' },
  edit: { ios: 'pencil', android: 'edit' },
  close: { ios: 'xmark', android: 'close' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  back: { ios: 'chevron.left', android: 'arrow_back' },
  mail: { ios: 'envelope.fill', android: 'mail' },
  lock: { ios: 'lock.fill', android: 'lock' },
  eye: { ios: 'eye', android: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  reset: { ios: 'arrow.counterclockwise', android: 'restart_alt' },
  fire: { ios: 'flame.fill', android: 'local_fire_department' },
  school: { ios: 'graduationcap.fill', android: 'school' },
  bolt: { ios: 'bolt.fill', android: 'bolt' },
  trophy: { ios: 'trophy.fill', android: 'trophy' },
  today: { ios: 'sun.max.fill', android: 'today' },
  alert: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  note: { ios: 'note.text', android: 'notes' },
  user: { ios: 'person.fill', android: 'person' },
} satisfies Record<string, { ios: SFSymbol; android: AndroidSymbol }>;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: ColorValue }) {
  const icon = icons[name];
  return <SymbolView name={{ ios: icon.ios, android: icon.android, web: icon.android }} size={size} tintColor={color} />;
}
