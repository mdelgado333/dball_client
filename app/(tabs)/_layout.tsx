import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Tabs } from "expo-router";
import { useTranslation } from 'react-i18next';

export default function TabLayout() {
  const { t } = useTranslation();
  return (
    <Tabs>
      <Tabs.Screen
      name="today"
      options={{
        title: t('tabs.today'),
        headerShown: false,
        tabBarIcon: ({ color }) => <FontAwesome size={28} name="home" color={color} />
        }}
        />
      <Tabs.Screen
      name="(explore)"
      options={{
        title: t('tabs.explore'),
        headerShown: false,

        tabBarIcon: ({ color }) => <FontAwesome size={28} name="search" color={color}/>
        }}
      />
      <Tabs.Screen
      name="profile"
      options={{
        title: t('tabs.profile'),
        headerShown: false,

        tabBarIcon: ({ color }) => <FontAwesome size={28} name="user" color={color}/>
        }}
      />
    </Tabs>
  )
}
