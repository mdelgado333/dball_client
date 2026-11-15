import { router, useLocalSearchParams } from "expo-router";
import React, {useState} from 'react';
import { View, Text, Pressable, StyleSheet } from "react-native";
import { FlatList } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from 'react-i18next';

const categoryPaths = {
    programs: "/(programs)/(category)"
  }

export default function CategoryScreen() {

    const { category } = useLocalSearchParams()
    const { t } = useTranslation();
    const categoryKey = category as string;
    const [isRecentOrFeatured, setIsRecentOrFeatured] = useState('recent');
    const navigateTo = (path: keyof typeof categoryPaths) => router.push({ pathname: `/(${path})/(category)`, params: { category } })


    return (
        <SafeAreaView edges={['top', 'left', 'right']} >
            <View>
                <View style={styles.containerLargeBubbles}>
                    <Pressable style={styles.largeBubble} onPress={()=>navigateTo("programs")}>
                        <Text>
                            { `${t('programs.prefix')} ${t(`categories.${categoryKey}`)}` }
                        </Text>
                    </Pressable>
                </View>

                <View style={styles.recientesDestacados}>

                    <Pressable
                    onPress={() => setIsRecentOrFeatured('recent')}
                    style={styles.pressables}>
                        <Text>
                            {t('explore.recent')}
                        </Text>
                    </Pressable>

                    <Pressable
                    onPress={() => setIsRecentOrFeatured('featured')}
                    style={styles.pressables}>
                        <Text>
                            {t('explore.featured')}
                        </Text>
                    </Pressable>
                </View>
                    {isRecentOrFeatured == 'recent' && (
                        <View>
                            <Text>
                                {t('explore.recent')}
                            </Text>
                        </View>
                    )}
                    {isRecentOrFeatured == 'featured' && (
                        <View>
                            <Text>
                                {t('explore.featured')}
                            </Text>
                        </View>
                    )}
            </View>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    recientesDestacados: {
        flexDirection: 'row',
        justifyContent: 'space-evenly'
    },
    pressables: {
        padding: 10,
        borderWidth: 1,

    },
    containerLargeBubbles:{
        padding: 10,
        height: 150,
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    largeBubble: {
        padding: 20,
        borderWidth: 1,
        alignItems: 'center',
        borderRadius: 10,
    }
})
