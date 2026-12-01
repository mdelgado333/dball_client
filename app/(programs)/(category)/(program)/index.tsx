import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text, View, ScrollView, ActivityIndicator } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import ProgramService from "../../../../services/program.service";
import type { ProgramDetail } from "../../../../lib/types";
import { useTranslation } from 'react-i18next';

export default function ProgramScreen() {
    const { programId } = useLocalSearchParams<{ programId: string }>();
    const { t } = useTranslation();

    const [program, setProgram] = useState<ProgramDetail | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!programId) return;
        setLoading(true);
        ProgramService.getProgramById(programId)
            .then(setProgram)
            .catch(err => console.log("Error fetching program: ", err))
            .finally(() => setLoading(false));
    }, [programId]);

    if (loading) {
        return (
            <SafeAreaView style={styles.center}>
                <ActivityIndicator size="large" />
                <Text>{t('common.loading')}</Text>
            </SafeAreaView>
        );
    }

    if (!program) {
        return (
            <SafeAreaView style={styles.center}>
                <Text>{t('common.not-found')}</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.page}>
            <ScrollView>
                <Text style={styles.title}>{program.title}</Text>
                <Text>{program.subtitle}</Text>
                <Text style={styles.description}>{program.description}</Text>

                {program.program_months.map(month => (
                    <View key={month.id} style={styles.month}>
                        <Text style={styles.monthTitle}>
                            {month.title ?? t('programs.month', { n: month.position })}
                        </Text>
                        {month.program_weeks.map(week => (
                            <View key={week.id} style={styles.week}>
                                <Text style={styles.weekTitle}>
                                    {week.title ?? t('programs.week', { n: week.position })}
                                </Text>
                                {week.program_days.map(day => (
                                    <View key={day.id} style={styles.dayItem}>
                                        <Text style={styles.dayLabel}>{t('programs.day', { n: day.day_of_week })}</Text>
                                        <Text>{day.workout?.title}</Text>
                                    </View>
                                ))}
                            </View>
                        ))}
                    </View>
                ))}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    page: {
        flex: 1,
        backgroundColor: "#fff",
        padding: 20,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#fff",
    },
    title: {
        fontSize: 20,
        fontWeight: "bold",
        marginBottom: 8,
    },
    description: {
        marginTop: 8,
        marginBottom: 20,
    },
    month: {
        marginBottom: 20,
    },
    monthTitle: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 8,
    },
    week: {
        marginBottom: 12,
    },
    weekTitle: {
        fontWeight: "600",
        marginBottom: 6,
    },
    dayItem: {
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 8,
    },
    dayLabel: {
        fontWeight: "600",
    },
});
