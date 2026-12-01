import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text, View, FlatList, Pressable, ActivityIndicator } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useEffect, useState } from "react";
import ProgramService from "../../../services/program.service";
import type { ContentCategory, Program } from "../../../lib/types";
import { useTranslation } from 'react-i18next';

export default function CategoryScreen() {
    const { category } = useLocalSearchParams<{ category: ContentCategory }>();
    const { t } = useTranslation();

    const [programs, setPrograms] = useState<Program[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!category) return;
        setLoading(true);
        ProgramService.getProgramsByCategory(category)
            .then(setPrograms)
            .catch(err => console.log("Error fetching programs: ", err))
            .finally(() => setLoading(false));
    }, [category]);

    return (
        <SafeAreaView style={styles.page}>
            <Text style={styles.title}>
                {`${t('programs.prefix')} ${t(`categories.${category}`)}`}
            </Text>

            {loading ? (
                <ActivityIndicator size="large" />
            ) : (
                <FlatList
                    data={programs}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                        <Pressable
                            style={styles.programItem}
                            onPress={() => router.push({ pathname: '/(programs)/(category)/(program)', params: { programId: item.id } })}
                        >
                            <Text style={styles.itemTitle}>{item.title}</Text>
                            <Text>{item.subtitle}</Text>
                        </Pressable>
                    )}
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    page: {
        flex: 1,
        backgroundColor: '#fff',
        padding: 20
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 20
    },
    programItem: {
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 10,
        width: '100%'
    },
    itemTitle: {
        fontWeight: '600',
        marginBottom: 4
    }
});
