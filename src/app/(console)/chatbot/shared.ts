export const TRADITIONS = ['general', 'vaishnava', 'shaiva', 'shakta', 'smarta', 'advaita', 'dvaita', 'vishishtadvaita', 'other'] as const;
export type Tradition = (typeof TRADITIONS)[number];
