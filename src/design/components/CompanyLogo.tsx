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
}

/** A company's logo in a white circle, like a stock list in a brokerage app. */
export function CompanyLogo({ uri, initials, muted }: CompanyLogoProps) {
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
        backgroundColor: showImage ? colors.surface : colors.sunken,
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
