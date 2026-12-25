export type FieldKind = 'signature' | 'initials' | 'date' | 'text' | 'checkbox';
export type SigningField = { id: string; kind: FieldKind; page: number; x: number; y: number; width: number; height: number; signer: string };
export type FieldValues = Record<string, string>;
