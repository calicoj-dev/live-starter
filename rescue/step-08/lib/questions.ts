// What the `see_questions` function returns. It never says which phone sent it.
export type Question = {
  id: string;
  text: string;
  status: "to_review" | "visible" | "answered" | "hidden";
  supports: number;
  mine: boolean;
  supported: boolean;
};
