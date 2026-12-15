import { useId, useState } from 'react';
import { Platform, Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '../theme';
import { font, layout, radius, space } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

/**
 * What the field holds. It sets the keyboard, autofill and capitalisation, so
 * password managers and phones fill the right thing.
 */
export type FieldKind = 'text' | 'name' | 'email' | 'password' | 'newPassword' | 'code' | 'search';

const KINDS: Record<FieldKind, Partial<TextInputProps>> = {
  text: { autoCapitalize: 'sentences' },
  name: { autoCapitalize: 'words', autoComplete: 'off' },
  email: { keyboardType: 'email-address', autoComplete: 'email', textContentType: 'emailAddress', autoCapitalize: 'none', inputMode: 'email' },
  password: { secureTextEntry: true, autoComplete: 'current-password', textContentType: 'password', autoCapitalize: 'none' },
  newPassword: { secureTextEntry: true, autoComplete: 'new-password', textContentType: 'newPassword', autoCapitalize: 'none', passwordRules: 'minlength: 8;' },
  code: { autoCapitalize: 'characters', autoComplete: 'off' },
  search: { autoCapitalize: 'none', inputMode: 'search', returnKeyType: 'search' },
};

export interface TextFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  /** Shown above the field. Without one, give an accessibilityLabel. */
  label?: string;
  placeholder?: string;
  accessibilityLabel?: string;
  kind?: FieldKind;
  /** Shown under the field in red, and announced. */
  error?: string;
  /** Shown under the field when there is no error. */
  hint?: string;
  /** Called on the keyboard's return key: submit the form. */
  onSubmit?: () => void;
  returnKeyType?: TextInputProps['returnKeyType'];
  autoFocus?: boolean;
  /** @deprecated Use kind="search". */
  search?: boolean;
}

/** A labelled text field with a visible focus ring, errors and the right keyboard. */
export function TextField({
  value,
  onChangeText,
  label,
  placeholder,
  accessibilityLabel,
  kind: kindProp,
  error,
  hint,
  onSubmit,
  returnKeyType,
  autoFocus,
  search,
}: TextFieldProps) {
  const kind: FieldKind = kindProp ?? (search ? 'search' : 'text');
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  const id = useId();
  const secret = kind === 'password' || kind === 'newPassword';
  const ring = error ? colors.loss : focused ? colors.focus : colors.line;

  return (
    <View style={{ gap: space.xs }}>
      {label ? (
        <Text variant="label" nativeID={`${id}-label`}>
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          minHeight: layout.searchHeight + space.xs,
          paddingHorizontal: space.md,
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          // A thicker border marks focus, so keyboard users can always see where they are.
          borderWidth: focused || error ? layout.borderStrong : layout.border,
          margin: focused || error ? 0 : layout.border,
          borderColor: ring,
        }}
      >
        {kind === 'search' ? <Icon name="search" size="sm" color="textFaint" /> : null}
        <TextInput
          {...KINDS[kind]}
          secureTextEntry={secret && !reveal}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          accessibilityLabel={label ? undefined : (accessibilityLabel ?? placeholder)}
          aria-labelledby={label ? `${id}-label` : undefined}
          aria-invalid={!!error}
          autoCorrect={false}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          returnKeyType={returnKeyType ?? (onSubmit ? 'go' : undefined)}
          style={[
            { flex: 1, ...font('body'), color: colors.text, paddingVertical: space.sm },
            // The border above is the focus ring; the browser's own outline would double it.
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          ]}
        />
        {secret ? (
          <Pressable
            onPress={() => setReveal((r) => !r)}
            accessibilityRole="button"
            accessibilityLabel={reveal ? 'Hide password' : 'Show password'}
            hitSlop={space.sm}
          >
            <Icon name={reveal ? 'eyeOff' : 'eye'} size="sm" color="textMuted" />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="small" color="loss" accessibilityLiveRegion="polite" role="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
