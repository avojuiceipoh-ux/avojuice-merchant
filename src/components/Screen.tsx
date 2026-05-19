import { SafeAreaView } from 'react-native-safe-area-context';
import { View, type ViewProps } from 'react-native';
import { ReactNode } from 'react';

interface ScreenProps extends ViewProps {
  children: ReactNode;
  safe?: boolean;
  bg?: string;
  className?: string;
}

export function Screen({ children, safe = true, bg = 'bg-white', className, ...rest }: ScreenProps) {
  const Container = safe ? SafeAreaView : View;
  return (
    <Container className={`flex-1 ${bg} ${className ?? ''}`} {...(rest as any)}>
      {children}
    </Container>
  );
}
