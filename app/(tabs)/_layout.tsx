import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { colors, fonts } from '../../constants/theme';

export default function TabLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border, paddingTop: 8 },
        tabBarLabelStyle: { fontSize: 11, marginTop: 4 },
      }}
    >
      <Tabs.Screen
        name="(explore)"
        options={{
          title: t('tabs.explore'),
          tabBarIcon: ({ color }) => <Icon name="tab-explore" size={24} color={color} />,
          tabBarLabelStyle: { fontSize: 11, marginTop: 4, fontFamily: fonts.semibold },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarIcon: ({ color }) => <Icon name="tab-profile" size={24} color={color} />,
          tabBarLabelStyle: { fontSize: 11, marginTop: 4, fontFamily: fonts.regular },
        }}
      />
    </Tabs>
  );
}
