import { tokens } from '@legible/ui';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bell } from '../../src/components/Bell';
import { createPickerHref, listNewHref } from '../../src/routes';
import { Icon, type IconName, Logo } from '../../src/ui';

function ActionIcon({ name }: { name: IconName }): React.JSX.Element {
  return (
    <View
      style={{
        width: 78,
        height: 78,
        borderRadius: tokens.radius.pill,
        backgroundColor: '#F8EFE8',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={36} color={tokens.color.accentDark} weight={2.25} />
    </View>
  );
}

function CreateActionCard({
  body,
  icon,
  onPress,
  testID,
  title,
}: {
  body: string;
  icon: IconName;
  onPress: () => void;
  testID: string;
  title: string;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      testID={testID}
      style={{
        minHeight: 132,
        borderRadius: tokens.radius.xl,
        backgroundColor: tokens.color.surface,
        borderWidth: 1,
        borderColor: 'rgba(217,212,204,0.42)',
        paddingHorizontal: tokens.spacing.lg,
        paddingVertical: tokens.spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.spacing.xl,
        ...tokens.elevation.card,
      }}
    >
      <ActionIcon name={icon} />
      <View style={{ flex: 1, gap: tokens.spacing.sm }}>
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontSize: tokens.fontSize.xl,
            fontWeight: tokens.fontWeight.bold,
            lineHeight: 27,
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            color: '#5F646B',
            fontFamily: tokens.fontFamily.medium,
            fontSize: tokens.fontSize.md,
            fontWeight: tokens.fontWeight.medium,
            lineHeight: 26,
          }}
        >
          {body}
        </Text>
      </View>
      <Icon name="chevron-right" size={30} color={tokens.color.accentDark} weight={2.4} />
    </Pressable>
  );
}

export default function PlusTab(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tokens.color.background }}
      contentContainerStyle={{
        paddingHorizontal: tokens.spacing.xl,
        paddingTop: insets.top + tokens.spacing.xl,
        paddingBottom: insets.bottom + 118,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={{
          gap: tokens.spacing.xxxl,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Logo size={36} showDot={false} />
          <Bell surface={false} marginRight={0} />
        </View>

        <View style={{ gap: tokens.spacing.lg }}>
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.bold,
              fontSize: tokens.fontSize.xxl,
              fontWeight: tokens.fontWeight.bold,
              lineHeight: 34,
            }}
          >
            What would you like to do?
          </Text>
          <CreateActionCard
            body={"Rate something you've experienced and share your thoughts."}
            icon="star-filled"
            onPress={() => router.push(createPickerHref('rate'))}
            testID="create-rate-option"
            title="Rate"
          />
          <CreateActionCard
            body={'Create a custom list for your favorite things, places, books and more.'}
            icon="bookmark"
            onPress={() => router.push(listNewHref())}
            testID="create-list-option"
            title="List"
          />
        </View>
      </View>
    </ScrollView>
  );
}
