import { useState } from 'react';
import { Image, View } from 'react-native';

import { colors } from '../theme';
import { layout } from '../tokens';
import { Text } from './Text';

export interface CompanyLogoProps {
  /** Where the logo image is. Without one, or if it fails to load, the initials show. */
  uri?: string;
  /** One or two letters shown until the image loads, or in its place. */
  initials: string;
  /** Dimmed, for a stock that cannot be picked. */
  muted?: boolean;
  /** The logo is drawn in white, so it sits on the accent instead of a white circle. */
  lightMark?: boolean;
}

/**
 * A company's logo in a white circle, like a stock list in a brokerage app. A
 * logo drawn in white sits on the accent instead, so it shows in light mode.
 */
export function CompanyLogo({ uri, initials, muted, lightMark }: CompanyLogoProps) {
  const [failed, setFailed] = useState(false);
  const size = layout.companyLogo;
  const showImage = !!uri && !failed;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: layout.border,
        borderColor: colors.line,
        backgroundColor: !showImage ? colors.sunken : lightMark ? colors.accent : colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        opacity: muted ? layout.disabledOpacity : 1,
      }}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          onError={() => setFailed(true)}
          resizeMode="contain"
          style={{ width: size * 0.7, height: size * 0.7 }}
        />
      ) : (
        <Text variant="caption" weight="heavy" color="textMuted">
          {initials}
        </Text>
      )}
    </View>
  );
}
