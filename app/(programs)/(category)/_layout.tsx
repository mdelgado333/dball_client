import { Stack } from "expo-router";

export default function ProgramsByCategoryLayout() {
    return (
        <Stack>
            <Stack.Screen name="index" options={{ headerShown: false }}/>
            <Stack.Screen name="(program)" options={{ headerShown: false }}/>
        </Stack>
    )
}