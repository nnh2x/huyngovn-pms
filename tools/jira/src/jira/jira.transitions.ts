export type JiraTransition = {
  id: string;
  name: string;
  to: { name: string };
};

export type JiraTransitionsResponse = {
  transitions: JiraTransition[];
};