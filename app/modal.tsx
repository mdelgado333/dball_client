import { Link, router} from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from 'react-native-elements';
import { useTranslation } from 'react-i18next';

export default function ModalScreen() {

    const isPresented = router.canGoBack();
    const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text>{t('subscription.title')}</Text>

      <View>
        <View style={styles.listItem}>
          <Icon name="check" size={20} color="#000"/>
          <Text>{t('subscription.unlock-library')}</Text>
        </View>
        <View style={styles.listItem}>
          <Icon name="check" size={20} color="#000"/>
          <Text>{t('subscription.unlock-workouts')}</Text>
        </View>
        <View style={styles.listItem}>
          <Icon name="check" size={20} color="#000"/>
          <Text>{t('subscription.unlock-courses')}</Text>
        </View>
        <View style={styles.listItem}>
          <Icon name="check" size={20} color="#000"/>
          <Text>{t('subscription.unlock-ai')}</Text>
        </View>
      </View>

      <View>
        <Pressable style={styles.pressable}>
          <View style={styles.cosa}>
            <Text>
              {t('subscription.annual')}
            </Text>
            <Text>
              {t('subscription.annual-badge')}
            </Text>
          </View>
          <Text>
            {t('subscription.annual-price')}
          </Text>
        </Pressable>
        <Pressable style={styles.pressable}>
        <View style={styles.cosa}>
            <Text>
              {t('subscription.quarterly')}
            </Text>
            <Text>
              {t('subscription.quarterly-badge')}
            </Text>
          </View>
          <Text>
            {t('subscription.quarterly-price')}
          </Text>
        </Pressable>
        <Pressable style={styles.pressable}>
          <Text>
            {t('subscription.monthly')}
          </Text>
          <Text>
            {t('subscription.monthly-price')}
          </Text>
        </Pressable>
      </View>

      <View style={styles.letraPequeña}>
        <Link href="/">
          {t('subscription.restore-purchase')}
        </Link>
        <Text> · </Text>
        <Link href="/">
        {t('subscription.terms')}
        </Link>
      </View>
      {isPresented && <Link href="../">{t('subscription.not-interested')}</Link>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letraPequeña: {
    alignItems: "center",
    flexDirection: "row",
  },
  listItem: {
    flexDirection: "row"
  },
  pressables: {
    flex: 1,
    flexDirection: "column"

  },
  cosa: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  pressable: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  }
});
