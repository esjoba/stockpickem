import { View } from 'react-native';

import { colors } from '../theme';
import { layout, radius } from '../tokens';
import { Icon } from './Icon';

/** A tick box, drawn only: the row around it takes the press. */
export function Checkbox({ checked, disabled }: { checked: boolean; disabled?: boolean }) {
  return (
    <View
      style={{
        width: layout.checkbox,
        height: layout.checkbox,
        borderRadius: radius.sm,
        borderWidth: checked ? 0 : layout.borderStrong,
        borderColor: colors.textFaint,
        backgroundColor: checked ? colors.accent : colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? layout.disabledOpacity : 1,
      }}
    >
      {checked ? <Icon name="check" size="sm" tint={colors.onAccent} /> : null}
    </View>
  );
}
