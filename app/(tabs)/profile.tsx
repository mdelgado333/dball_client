import { Text, View, StyleSheet, Image } from 'react-native';
import { Icon } from 'react-native-elements';
import { useTranslation } from 'react-i18next';

export default function ProfileScreen() {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Mike Delgado</Text>
      <Text>{t('profile.joined-in', { date: 'febrero de 2025' })}</Text>
      <View>
        <Text>
          {t('profile.stats')}
        </Text>
        <View>
          <Icon name="clock" size={20} color="#000"/>
          <View>
            <Text>
              35 minutos
            </Text>
            <Text>
              {t('profile.avg-daily-time')}
            </Text>
          </View>
          <Icon name="check" size={20} color="#000"/>
          <View>
            <Text>
              23546 Minutos
            </Text>
            <Text>
              {t('profile.total-time')}
            </Text>
          </View>
          <Icon name="check" size={20} color="#000"/>
          <View>
            <Text>
              253 Sesiones
            </Text>
            <Text>
              {t('profile.sessions-completed')}
            </Text>
          </View>
          <Icon name="check" size={20} color="#000"/>
          <View>
            <Text>

            </Text>
            <Text>

            </Text>
          </View>
        </View>
      </View>
      <View>
        <Text>

        </Text>
        <View>
        <Icon name="check" size={20} color="#000"/>
        <View>
          <Text>

          </Text>
          <Text>

          </Text>
        </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    color: '#000',
  },
  imageContainer: {
    height: 25,
    width: 25
  },
  profileImg: {
    resizeMode: "contain"
  }
});
