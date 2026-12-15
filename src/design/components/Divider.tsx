import { View } from 'react-native';

import { colors } from '../theme';
import { layout } from '../tokens';

export function Divider() {
  return <View style={{ height: layout.border, backgroundColor: colors.line, alignSelf: 'stretch' }} />;
}
