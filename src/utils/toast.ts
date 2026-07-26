import Toast from "react-native-toast-message";

type ToastType = "success" | "error" | "info" | "warning";

export const showToast = (type: ToastType, message: string) => {
  let backgroundColor: string;

  switch (type) {
    case "success":
      backgroundColor = "#32CD32"; // Green
      break;
    case "error":
      backgroundColor = "#FF4444"; // Red
      break;
    case "warning":
      backgroundColor = "#F59E0B"; // Amber
      break;
    case "info":
      backgroundColor = "#60A5FA"; // Blue
      break;
  }

  Toast.show({
    type: type,
    text1:
      type === "success"
        ? "Success"
        : type === "error"
          ? "Error"
          : type === "warning"
            ? "Warning"
            : "Info",
    text2: message,
    props: { backgroundColor },
    position: "top",
    visibilityTime: 3000,
  });
};
