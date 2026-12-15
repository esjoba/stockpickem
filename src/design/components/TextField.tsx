import { TextInput, View } from 'react-native';

import { colors } from '../theme';
import { fontFamily, layout, radius, space, typeScale } from '../tokens';
import { Icon } from './Icon';

export interface TextFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  search?: boolean;
}

export function TextField({ value, onChangeText, placeholder, accessibilityLabel, search }: TextFieldProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: layout.searchHeight,
        paddingHorizontal: space.md,
        borderRadius: radius.full,
        backgroundColor: colors.surface,
        borderWidth: layout.border,
        borderColor: colors.line,
      }}
    >
      {search ? <Icon name="search" size="sm" color="textFaint" /> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ flex: 1, fontFamily: fontFamily.sans, ...typeScale.body, color: colors.text, paddingVertical: space.sm, outlineStyle: 'none' } as object}
      />
    </View>
  );
}
