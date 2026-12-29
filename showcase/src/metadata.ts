export interface Member {
  name: string;
  type: string;
  description: string;
  /** Has to be given. */
  required?: true;
  /** The form of the type that has this field, such as `type = "server"`. */
  only?: string;
}
/** A type that the properties of a component name. */
export interface Kind {
  /** With its type parameters. */
  title: string;
  /** The folder of the library, such as `components/table`. Empty for a type of another package. */
  path: string;
  description: string;
  /** The fields of an object. */
  members?: Member[];
  /** What another type stands for, such as `'sm' | 'md'`. */
  text?: string;
}
export interface Types {
  kinds: Record<string, Kind>;
  /** The types behind each entry of `api` in the metadata, the nearest ones first. */
  uses: Record<string, string[]>;
}
export interface Metadata {
  version: string;
  api: Record<string, Member[]>;
  /** The optional packages and their versions, from the peer dependencies. */
  packages: Record<string, string>;
  inventorySha: string;
  parity: { name: string; implementationStatus: string; angularPath: string }[];
}
