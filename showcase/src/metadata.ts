export type Member = { name: string; type: string; description: string };
export interface Metadata {
  version: string;
  api: Record<string, Member[]>;
  inventorySha: string;
  parity: { name: string; implementationStatus: string; task: string; angularPath: string }[];
}
