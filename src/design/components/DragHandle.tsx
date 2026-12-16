import { View, type GestureResponderHandlers } from 'react-native';

import { layout } from '../tokens';
import { Icon } from './Icon';

export interface DragHandleProps {
  /** Read out in place of a visible label. */
  accessibilityLabel: string;
  /** The responder handlers that run the drag, such as a PanResponder's. */
  handlers: GestureResponderHandlers;
  /** While its row is being dragged. */
  active?: boolean;
}

/** Two lines at the start of a row: press and drag them to move the row. */
export function DragHandle({ accessibilityLabel, handlers, active }: DragHandleProps) {
  return (
    <View
      {...handlers}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Drag onto another row to switch them"
      style={
        {
          width: layout.dragHandle,
          height: layout.hitTarget,
          alignItems: 'center',
          justifyContent: 'center',
          cursor: active ? 'grabbing' : 'grab',
          userSelect: 'none',
          touchAction: 'none',
        } as object
      }
    >
      <Icon name="grip" color={active ? 'accentText' : 'textFaint'} />
    </View>
  );
}
