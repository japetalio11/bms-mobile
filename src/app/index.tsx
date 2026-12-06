import { Redirect } from "expo-router";
import { View, ActivityIndicator, Image } from "react-native";
import { useAuth } from "../context/UserContext";
const logo = require("../../assets/images/silang-logo.png");

export default function Index() {
  const { isAuthenticated, isLoadingStorage } = useAuth();

  if (isLoadingStorage) {
    return (
      <View
        style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" }}
      >
        <Image source={logo} style={{ width: 120, height: 120, marginBottom: 20 }} resizeMode="contain" />
        <ActivityIndicator size="large" color="#003f2c" />
      </View>
    );
  }

  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/(auth)/login" />;
}
