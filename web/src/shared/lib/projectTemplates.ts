import type { TaskLanguage } from "./parseTask";

/** The limits of the API, checked before so that a project is never created by half. */
export const MAX_PROJECTS = 10;
export const MAX_TASKS = 100;

export interface ProjectTemplate {
  id: "travel" | "study" | "work" | "home";
  name: string;
  tasks: string[];
}

const pt: ProjectTemplate[] = [
  {
    id: "travel",
    name: "Viagem",
    tasks: [
      "Definir destino e datas",
      "Conferir documentos e validade",
      "Comprar passagens",
      "Reservar hospedagem",
      "Contratar seguro viagem",
      "Montar o roteiro",
      "Fazer a mala",
      "Fazer o check-in",
    ],
  },
  {
    id: "study",
    name: "Estudos",
    tasks: [
      "Listar os assuntos",
      "Montar o cronograma",
      "Separar livros e materiais",
      "Estudar o primeiro assunto",
      "Fazer exercícios",
      "Revisar as anotações",
      "Fazer um simulado",
    ],
  },
  {
    id: "work",
    name: "Trabalho",
    tasks: [
      "Definir o objetivo e o prazo",
      "Listar as entregas",
      "Combinar quem faz o quê",
      "Preparar a primeira versão",
      "Pedir opiniões",
      "Fazer os ajustes",
      "Entregar",
    ],
  },
  {
    id: "home",
    name: "Casa",
    tasks: [
      "Fazer a lista do mercado",
      "Pagar as contas do mês",
      "Lavar as roupas",
      "Limpar a cozinha",
      "Limpar o banheiro",
      "Separar o que doar",
      "Resolver pequenos consertos",
    ],
  },
];

const en: ProjectTemplate[] = [
  {
    id: "travel",
    name: "Trip",
    tasks: [
      "Choose destination and dates",
      "Check documents and expiry dates",
      "Buy tickets",
      "Book a place to stay",
      "Get travel insurance",
      "Plan the itinerary",
      "Pack",
      "Check in",
    ],
  },
  {
    id: "study",
    name: "Studies",
    tasks: [
      "List the topics",
      "Make a schedule",
      "Gather books and materials",
      "Study the first topic",
      "Do exercises",
      "Review the notes",
      "Take a practice test",
    ],
  },
  {
    id: "work",
    name: "Work",
    tasks: [
      "Set the goal and the deadline",
      "List the deliverables",
      "Agree on who does what",
      "Prepare the first version",
      "Ask for feedback",
      "Make adjustments",
      "Deliver",
    ],
  },
  {
    id: "home",
    name: "Home",
    tasks: [
      "Write the shopping list",
      "Pay the monthly bills",
      "Do the laundry",
      "Clean the kitchen",
      "Clean the bathroom",
      "Sort things to donate",
      "Do small repairs",
    ],
  },
];

const it: ProjectTemplate[] = [
  {
    id: "travel",
    name: "Viaggio",
    tasks: [
      "Scegliere destinazione e date",
      "Controllare documenti e scadenze",
      "Comprare i biglietti",
      "Prenotare l'alloggio",
      "Fare l'assicurazione di viaggio",
      "Preparare l'itinerario",
      "Fare la valigia",
      "Fare il check-in",
    ],
  },
  {
    id: "study",
    name: "Studio",
    tasks: [
      "Elencare gli argomenti",
      "Preparare il calendario",
      "Raccogliere libri e materiali",
      "Studiare il primo argomento",
      "Fare esercizi",
      "Ripassare gli appunti",
      "Fare una simulazione",
    ],
  },
  {
    id: "work",
    name: "Lavoro",
    tasks: [
      "Definire obiettivo e scadenza",
      "Elencare le consegne",
      "Decidere chi fa cosa",
      "Preparare la prima versione",
      "Chiedere pareri",
      "Fare le modifiche",
      "Consegnare",
    ],
  },
  {
    id: "home",
    name: "Casa",
    tasks: [
      "Scrivere la lista della spesa",
      "Pagare le bollette del mese",
      "Fare il bucato",
      "Pulire la cucina",
      "Pulire il bagno",
      "Scegliere cosa donare",
      "Fare piccole riparazioni",
    ],
  },
];

export const PROJECT_TEMPLATES: Record<TaskLanguage, ProjectTemplate[]> = {
  "pt-BR": pt,
  "en-US": en,
  "it-IT": it,
};
