import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text, View, FlatList, Pressable } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { router } from "expo-router";
import ProgramService from "../../../services/program.service"; // Adjust path if needed
import { useTranslation } from 'react-i18next';

interface Program {
    _id: string;
    info: {
        title: string;
        subtitle: string;
        description: string;
    };
}

export default function CategoryScreen() {
    const { category } = useLocalSearchParams();
    const { t } = useTranslation();
    const categoryKey = category as string;

    const [programs, setPrograms] = useState()
    useEffect(() => {
        loadPrograms()
        console.log('Empieza aqui: ',category)
    }, [])

    const loadPrograms = () => {
        ProgramService.getAllPrograms()
            .then(({ data }) => {
                console.log("Fetched programs: ", data)
                // data.cycles is the Express wire shape; renamed to data.programs when Supabase lands
                console.log(data.cycles)
                const filteredPrograms = data.cycles.filter((program:any) => program.dballInfo.typeOfContent === category )
                console.log(`${category} programs`)
                console.log(filteredPrograms)
                setPrograms(filteredPrograms)
                console.log()
            })
            .catch(err => {
                console.log("Error fetching programs: ", err);
            });
    };

    return (
        <SafeAreaView >
                    <View>
                    <Text style={styles.title}>
                        {`${t('programs.prefix')} ${t(`categories.${categoryKey}`)}`}
                    </Text>

                    <FlatList
                        data={programs}
                        keyExtractor={(item) => item._id}
                        renderItem={({ item }) => (
                            <View style={styles.workoutItem}>
                                <Pressable onPress={() => router.push({pathname: '/(programs)/(category)/(program)', params: {programId: item._id}})}>
                                    <Text>
                                        {item.info.title}
                                    </Text>
                                </Pressable>
                            </View>
                        )}
                    />
                    </View>
                </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    page: {
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 20
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 20
    },
    workoutItem: {
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 10,
        width: '100%'
    }
});
