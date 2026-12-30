import { expect, it } from "vitest";
import { parseTask, type TaskLanguage } from "../parseTask";
import { PROJECT_TEMPLATES } from "../projectTemplates";

const languages = Object.keys(PROJECT_TEMPLATES) as TaskLanguage[];

it("has the same templates, with as many tasks, in every language", () => {
  const shape = (language: TaskLanguage) =>
    PROJECT_TEMPLATES[language].map(({ id, tasks }) => [id, tasks.length]);
  for (const language of languages) expect(shape(language)).toEqual(shape("pt-BR"));
});

it("has no task that would read as a date", () => {
  for (const language of languages) {
    for (const title of PROJECT_TEMPLATES[language].flatMap(({ tasks }) => tasks)) {
      expect(parseTask(title, language, new Date())).toBeNull();
    }
  }
});
