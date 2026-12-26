import { Alert, Platform } from "react-native";
import { toast } from "@/components/ui/toast";

export function notifySuccess(title: string, description?: string) {
  if (Platform.OS === "web") {
    toast.success(title, description ? { description } : undefined);
  } else {
    Alert.alert(title, description || "");
  }
}

export function notifyError(title: string, description?: string) {
  if (Platform.OS === "web") {
    toast.error(title, description ? { description } : undefined);
  } else {
    Alert.alert(title, description || "");
  }
}

export function notifyInfo(title: string, description?: string) {
  if (Platform.OS === "web") {
    toast(title, description ? { description } : undefined);
  } else {
    Alert.alert(title, description || "");
  }
}
