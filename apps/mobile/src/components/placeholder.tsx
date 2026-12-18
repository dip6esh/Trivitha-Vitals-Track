import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Muted, Title } from '@/components/ui';
import { colors } from '@/lib/theme';

export function Placeholder({ title, phase }: { title: string; phase: number }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: 20, gap: 8 }}>
        <Title>{title}</Title>
        <Muted>{`Planned for Phase ${phase}.`}</Muted>
      </View>
    </SafeAreaView>
  );
}
