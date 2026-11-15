import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text, View, FlatList, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import ProgramService from "../../../../services/program.service";
import { useTranslation } from 'react-i18next';

interface Workout {
    _id: string;
    name: string;
    description: string;
    week: number;
    day: number;
}

interface Program {
    _id: string;
    info: {
        title: string;
        subtitle: string;
        description: string;
    };
    workouts: Workout[];
}

export default function ProgramScreen() {
    const { programId } = useLocalSearchParams();
    const { t } = useTranslation();

    const [program, setProgram] = useState<Program | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadProgram();
    }, [programId]);

    const loadProgram = () => {
        setLoading(true);
        ProgramService.getProgramById(programId)
            .then(({ data }) => {
                console.log("Fetched program: ", data);
                setProgram(data);
            })
            .catch(err => {
                console.log("Error fetching program: ", err);
            })
            .finally(() => setLoading(false));
    };

    console.log({programWorkouts: program?.workouts})

    if (loading) {
        return (
            <SafeAreaView style={styles.page}>
                <ActivityIndicator size="large" color="#0000ff" />
                <Text>{t('common.loading')}</Text>
            </SafeAreaView>
        );
    }

    if (!program) {
        return (
            <SafeAreaView style={styles.page}>
                <Text>{t('common.not-found')}</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.page}>
            <Text style={styles.title}>{program.info.title}</Text>
            <Text>{program.info.subtitle}</Text>
            <Text>{program.info.description}</Text>

            {/* Display Workouts */}
            <FlatList
                data={program.workouts}  // Now using program.workouts as the data
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                    <View style={styles.workoutItem}>
                        <Text>Week: {item.week}</Text>
                        <Text>Day: {item.day}</Text>
                    </View>
                )}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    page: {
        alignItems: "center",
        backgroundColor: "#fff",
        padding: 20,
    },
    title: {
        fontSize: 20,
        fontWeight: "bold",
        marginBottom: 20,
    },
    workoutItem: {
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 10,
        width: "100%",
    },
});
