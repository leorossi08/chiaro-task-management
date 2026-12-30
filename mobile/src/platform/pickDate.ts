import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";

/** Opens the phone's own calendar or clock. Null when the person gives up. */
export function pickDate(mode: "date" | "time", value: Date): Promise<Date | null> {
  return new Promise((resolve) => {
    DateTimePickerAndroid.open({
      mode,
      value,
      onValueChange: (_event, date) => resolve(new Date(date)),
      onDismiss: () => resolve(null),
      onError: () => resolve(null),
    });
  });
}
