import { deleteDatabaseAsync, openDatabaseAsync } from "expo-sqlite";

/** One file for each account, so that two people never share a list. */
const fileOf = (userId: string) => `chiaro-${userId}.db`;

export const openDatabase = (userId: string) => openDatabaseAsync(fileOf(userId));
export const deleteDatabase = (userId: string) => deleteDatabaseAsync(fileOf(userId));
