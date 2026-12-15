import { View } from 'react-native';

import { colors } from '../theme';
import { avatarPalette, layout, radius, type AvatarColor } from '../tokens';
import { Text } from './Text';

export interface AvatarProps {
  initials: string;
  color: AvatarColor;
  size?: keyof typeof layout.avatar;
  /** A ring in the accent colour, for the signed-in manager. */
  ring?: boolean;
}

export function Avatar({ initials, color, size = 'md', ring }: AvatarProps) {
  const d = layout.avatar[size];
  return (
    <View
      style={{
        width: d,
        height: d,
        borderRadius: radius.full,
        backgroundColor: avatarPalette[color],
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: ring ? layout.borderStrong : 0,
        borderColor: colors.accent,
      }}
    >
      <Text variant={size === 'lg' ? 'title' : size === 'md' ? 'label' : 'micro'} color="onInverse">
        {initials}
      </Text>
    </View>
  );
}
