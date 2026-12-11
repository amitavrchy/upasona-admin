'use client';

import { useQuery } from '@tanstack/react-query';
import type { JsonSchema } from '@/components/schema-form';

export type ApiParam = { name: string; in: string; required?: boolean; schema?: JsonSchema };

/** Body schema and parameters of one API operation, from the bundled OpenAPI document. */
export function useOperation(path: string, method: 'get' | 'post' | 'patch' | 'put') {
  return useQuery({
    queryKey: ['schema', method, path],
    queryFn: async () => {
      const res = await fetch(`/api/schema?path=${encodeURIComponent(path)}&method=${method}`);
      if (!res.ok) throw new Error(`No ${method.toUpperCase()} ${path} in the API document`);
      return (await res.json()) as { body: JsonSchema | null; parameters: ApiParam[] };
    },
    staleTime: Infinity,
  });
}
