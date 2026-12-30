import { expect, it } from "vitest";
import { parseTask, type TaskLanguage } from "../parseTask";

const now = new Date(2026, 11, 30, 9, 0); // A Wednesday.

function read(text: string, language: TaskLanguage = "pt-BR") {
  const task = parseTask(text, language, now);
  if (!task) return null;
  const { due, title } = task;
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`;
  return `${title} | ${day} ${pad(due.getHours())}:${pad(due.getMinutes())}`;
}

it.each([
  ["Pagar luz sexta 10h", "Pagar luz | 2027-01-01 10:00"],
  ["Pagar luz até sexta-feira às 10:00", "Pagar luz | 2027-01-01 10:00"],
  ["Reunião amanhã às 15h30", "Reunião | 2026-12-31 15:30"],
  ["Reunião às 15h com Ana amanhã", "Reunião com Ana | 2026-12-31 15:00"],
  ["Dentista 5/1 14h", "Dentista | 2027-01-05 14:00"],
  ["Dentista 05/01/2027 às 3 da tarde", "Dentista | 2027-01-05 15:00"],
  ["Prova 10 de janeiro", "Prova | 2027-01-10 23:59"],
  ["Entregar relatório dia 5", "Entregar relatório | 2027-01-05 23:59"],
  ["Entregar relatório dia 31 às 18h", "Entregar relatório | 2026-12-31 18:00"],
  ["Ligar para o banco daqui a 2 dias", "Ligar para o banco | 2027-01-01 23:59"],
  ["Viajar depois de amanhã", "Viajar | 2027-01-01 23:59"],
  ["hoje 18h comprar pão", "comprar pão | 2026-12-30 18:00"],
  ["Almoço domingo ao meio-dia", "Almoço | 2027-01-03 12:00"],
  ["Estudar segunda que vem", "Estudar | 2027-01-04 23:59"],
  ["Aula quarta", "Aula | 2027-01-06 23:59"],
  ["Ligar às 8h", "Ligar | 2026-12-31 08:00"],
  ["Correr 2h amanhã", "Correr 2h | 2026-12-31 23:59"],
])("reads Portuguese: %s", (text, expected) => {
  expect(read(text)).toBe(expected);
});

it.each([
  ["Pay bill Friday 10am", "Pay bill | 2027-01-01 10:00"],
  ["Call mom tomorrow at 5", "Call mom | 2026-12-31 17:00"],
  ["Dentist Jan 5 at 2:30pm", "Dentist | 2027-01-05 14:30"],
  ["Dentist 1/5", "Dentist | 2027-01-05 23:59"],
  ["Send the report by the 5th", "Send the report | 2027-01-05 23:59"],
  ["Renew passport in 2 weeks", "Renew passport | 2027-01-13 23:59"],
])("reads English: %s", (text, expected) => {
  expect(read(text, "en-US")).toBe(expected);
});

it.each([
  ["Pagare la luce venerdì alle 10", "Pagare la luce | 2027-01-01 10:00"],
  ["Dentista domani alle 15:30", "Dentista | 2026-12-31 15:30"],
  ["Esame il 10 gennaio", "Esame | 2027-01-10 23:59"],
  ["Chiamare la banca tra 3 giorni", "Chiamare la banca | 2027-01-02 23:59"],
])("reads Italian: %s", (text, expected) => {
  expect(read(text, "it-IT")).toBe(expected);
});

it.each([
  "Ler capítulo 3",
  "Ler 2h de livro",
  "Escrever a segunda parte",
  "Revisar as 10 tarefas",
  "Festa 30/02",
  "Comprar 3 ovos",
  "sexta 10h",
  "",
])("leaves alone what is not a date: %s", (text) => {
  expect(read(text)).toBeNull();
});
