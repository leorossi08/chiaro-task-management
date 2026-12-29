import Constants from "expo-constants";
import { deleteDatabase, openDatabase } from "./platform/database";
import { vault } from "./platform/vault";
import { onWake } from "./platform/wake";
import { Session } from "./session";
import { createSend } from "./sync/api";

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "https://chiaro-task-management.vercel.app/api";

export const session = new Session({
  send: createSend(API_URL.replace(/\/$/, ""), Constants.expoConfig?.version ?? "0.0.0"),
  vault,
  openDatabase,
  deleteDatabase,
  onWake,
});
